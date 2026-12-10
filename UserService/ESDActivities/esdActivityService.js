
const db = require("../../config/database");

const formatActivityRow = (row) => {
  if (!row) return null;

  return {
    ...row,
    accepted_count: Number(row.accepted_count ?? 0),
    declined_count: Number(row.declined_count ?? 0),
    my_response_status: row.my_response_status || "PENDING",
    my_response_date: row.my_response_date || null,
  };
};

const ACTIVITY_SELECT_BASE = `
  SELECT
      a.activity_id,
      a.name,
      a.description,
      DATE_FORMAT(a.activity_date, '%Y-%m-%d')
        AS activity_date,
      a.status,
      a.created_by,
      a.created_at,
      a.updated_at,
      u.first_name,
      u.last_name,
      COALESCE(counts.accepted_count, 0) AS accepted_count,
      COALESCE(counts.declined_count, 0) AS declined_count,
      COALESCE(my_p.response_status, 'PENDING') AS my_response_status,
      my_p.response_date AS my_response_date
   FROM esd_activities a
   INNER JOIN user u
     ON a.created_by = u.user_id
   LEFT JOIN (
     SELECT
       p.activity_id,
       SUM(CASE WHEN p.response_status = 'ACCEPTED' THEN 1 ELSE 0 END) AS accepted_count,
       SUM(CASE WHEN p.response_status = 'DECLINED' THEN 1 ELSE 0 END) AS declined_count
     FROM esd_activity_participant p
     INNER JOIN (
       SELECT activity_id, user_id, MAX(participant_id) AS latest_participant_id
       FROM esd_activity_participant
       GROUP BY activity_id, user_id
     ) latest
       ON latest.latest_participant_id = p.participant_id
     GROUP BY p.activity_id
   ) counts
     ON counts.activity_id = a.activity_id
   LEFT JOIN (
     SELECT
       p.activity_id,
       p.response_status,
       p.response_date
     FROM esd_activity_participant p
     INNER JOIN (
       SELECT activity_id, MAX(participant_id) AS latest_participant_id
       FROM esd_activity_participant
       WHERE user_id = ?
       GROUP BY activity_id
     ) my_latest
       ON my_latest.latest_participant_id = p.participant_id
   ) my_p
     ON my_p.activity_id = a.activity_id
`;

// ============================================
// CREATE ACTIVITY
// ============================================

const createActivity = async ({
  name,
  description,
  activity_date,
  created_by,
}) => {
  const [result] = await db.execute(
    `INSERT INTO esd_activities
      (name, description, activity_date, created_by)
     VALUES (?, ?, ?, ?)`,
    [name, description, activity_date, created_by]
  );

  return getActivityById(result.insertId, created_by);
};

// ============================================
// GET ALL ACTIVITIES
// ============================================

const getAllActivities = async (userId = null) => {
  const [rows] = await db.execute(
    `${ACTIVITY_SELECT_BASE}
     ORDER BY a.activity_date DESC, a.activity_id DESC`,
    [userId || null]
  );

  return rows.map(formatActivityRow);
};

// ============================================
// GET ACTIVITY BY ID
// ============================================

const getActivityById = async (id, userId = null) => {
  const [rows] = await db.execute(
    `${ACTIVITY_SELECT_BASE}
     WHERE a.activity_id = ?`,
    [userId || null, id]
  );

  return formatActivityRow(rows[0] || null);
};

// ============================================
// RESPOND TO ACTIVITY
// ============================================

const updateParticipantResponse = async (
  activityId,
  userId,
  responseStatus
) => {
  await db.execute(
    `UPDATE esd_activity_participant
     SET response_status = ?,
         response_date = NOW()
     WHERE activity_id = ?
       AND user_id = ?`,
    [responseStatus, activityId, userId]
  );
};

const respondToActivity = async (
  activityId,
  userId,
  responseStatus
) => {
  const [existing] = await db.execute(
    `SELECT participant_id
     FROM esd_activity_participant
     WHERE activity_id = ?
       AND user_id = ?
     LIMIT 1`,
    [activityId, userId]
  );

  if (existing.length > 0) {
    await updateParticipantResponse(
      activityId,
      userId,
      responseStatus
    );
  } else {
    try {
      await db.execute(
        `INSERT INTO esd_activity_participant
          (activity_id, user_id, response_status, response_date)
         VALUES (?, ?, ?, NOW())`,
        [activityId, userId, responseStatus]
      );
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY") {
        await updateParticipantResponse(
          activityId,
          userId,
          responseStatus
        );
      } else {
        throw error;
      }
    }
  }

  return getActivityById(activityId, userId);
};

// ============================================
// UPDATE ACTIVITY
// ============================================

const updateActivity = async (
  id,
  { name, description, activity_date, status }
) => {
  const [result] = await db.execute(
    `UPDATE esd_activities
     SET name = ?,
         description = ?,
         activity_date = ?,
         status = ?
     WHERE activity_id = ?`,
    [name, description, activity_date, status, id]
  );

  if (result.affectedRows === 0) {
    return null;
  }

  return getActivityById(id);
};

// ============================================
// DELETE ACTIVITY
// ============================================

const deleteActivity = async (id) => {
  const [result] = await db.execute(
    `DELETE FROM esd_activities
     WHERE activity_id = ?`,
    [id]
  );

  return result.affectedRows > 0;
};

module.exports = {
  createActivity,
  getAllActivities,
  getActivityById,
  respondToActivity,
  updateActivity,
  deleteActivity,
};
