jest.mock("../UserService/ESDActivities/esdActivityService", () => ({
  createActivity: jest.fn(),
  getAllActivities: jest.fn(),
  getActivityById: jest.fn(),
  respondToActivity: jest.fn(),
  updateActivity: jest.fn(),
  deleteActivity: jest.fn(),
}));

const activityService = require("../UserService/ESDActivities/esdActivityService");
const {
  getAllActivities,
  respondToActivity,
} = require("../controllers/ESDactivityController/esdActivityController");

const mockRes = () => {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
};

describe("esdActivityController", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("getAllActivities", () => {
    it("passes authenticated user_id to service and returns activities with counts", async () => {
      const activities = [
        {
          activity_id: 1,
          name: "Supplier Day",
          accepted_count: 4,
          declined_count: 1,
          my_response_status: "ACCEPTED",
        },
      ];
      activityService.getAllActivities.mockResolvedValue(activities);

      const req = { user: { user_id: 12, role_id: 1 } };
      const res = mockRes();

      await getAllActivities(req, res);

      expect(activityService.getAllActivities).toHaveBeenCalledWith(12);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        count: 1,
        data: activities,
      });
    });
  });

  describe("respondToActivity", () => {
    it("records ACCEPTED response for a scheduled activity", async () => {
      const existing = {
        activity_id: 7,
        status: "SCHEDULED",
      };
      const updated = {
        activity_id: 7,
        status: "SCHEDULED",
        accepted_count: 1,
        declined_count: 0,
        my_response_status: "ACCEPTED",
      };

      activityService.getActivityById.mockResolvedValue(existing);
      activityService.respondToActivity.mockResolvedValue(updated);

      const req = {
        params: { id: "7" },
        user: { user_id: 15, role_id: 1 },
        body: { response_status: "accepted" },
      };
      const res = mockRes();

      await respondToActivity(req, res);

      expect(activityService.respondToActivity).toHaveBeenCalledWith(
        7,
        15,
        "ACCEPTED"
      );
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Event accepted successfully.",
        data: updated,
      });
    });

    it("returns 400 when response_status is invalid", async () => {
      const req = {
        params: { id: "7" },
        user: { user_id: 15, role_id: 1 },
        body: { response_status: "MAYBE" },
      };
      const res = mockRes();

      await respondToActivity(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(activityService.respondToActivity).not.toHaveBeenCalled();
    });

    it("returns 404 when activity does not exist", async () => {
      activityService.getActivityById.mockResolvedValue(null);

      const req = {
        params: { id: "999" },
        user: { user_id: 15, role_id: 1 },
        body: { response_status: "DECLINED" },
      };
      const res = mockRes();

      await respondToActivity(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(activityService.respondToActivity).not.toHaveBeenCalled();
    });

    it("returns 400 when activity is not SCHEDULED", async () => {
      activityService.getActivityById.mockResolvedValue({
        activity_id: 7,
        status: "CANCELLED",
      });

      const req = {
        params: { id: "7" },
        user: { user_id: 15, role_id: 1 },
        body: { response_status: "ACCEPTED" },
      };
      const res = mockRes();

      await respondToActivity(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(activityService.respondToActivity).not.toHaveBeenCalled();
    });
  });
});
