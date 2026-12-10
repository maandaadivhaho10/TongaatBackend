jest.mock("../config/database", () => ({
  execute: jest.fn(),
}));

const db = require("../config/database");
const {
  getAllActivities,
  getActivityById,
  respondToActivity,
} = require("../UserService/ESDActivities/esdActivityService");

describe("esdActivityService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("getAllActivities", () => {
    it("formats accepted/declined counts and default response status", async () => {
      db.execute.mockResolvedValue([
        [
          {
            activity_id: 3,
            name: "Supplier Day",
            accepted_count: "4",
            declined_count: "1",
            my_response_status: null,
            my_response_date: null,
          },
        ],
      ]);

      const result = await getAllActivities(12);

      expect(db.execute).toHaveBeenCalledWith(
        expect.stringContaining("esd_activity_participant"),
        [12]
      );
      expect(result).toEqual([
        {
          activity_id: 3,
          name: "Supplier Day",
          accepted_count: 4,
          declined_count: 1,
          my_response_status: "PENDING",
          my_response_date: null,
        },
      ]);
    });
  });

  describe("getActivityById", () => {
    it("returns null when activity is not found", async () => {
      db.execute.mockResolvedValue([[]]);

      const result = await getActivityById(99, 12);

      expect(db.execute).toHaveBeenCalledWith(
        expect.stringContaining("WHERE a.activity_id = ?"),
        [12, 99]
      );
      expect(result).toBeNull();
    });
  });

  describe("respondToActivity", () => {
    it("inserts a new participant response when none exists", async () => {
      db.execute
        .mockResolvedValueOnce([[]])
        .mockResolvedValueOnce([{ insertId: 1 }])
        .mockResolvedValueOnce([
          [
            {
              activity_id: 7,
              accepted_count: 1,
              declined_count: 0,
              my_response_status: "ACCEPTED",
            },
          ],
        ]);

      const result = await respondToActivity(7, 15, "ACCEPTED");

      expect(db.execute).toHaveBeenNthCalledWith(
        2,
        expect.stringContaining("INSERT INTO esd_activity_participant"),
        [7, 15, "ACCEPTED"]
      );
      expect(result.my_response_status).toBe("ACCEPTED");
    });

    it("updates the existing participant response without inserting duplicates", async () => {
      db.execute
        .mockResolvedValueOnce([[{ participant_id: 10 }]])
        .mockResolvedValueOnce([{ affectedRows: 1 }])
        .mockResolvedValueOnce([
          [
            {
              activity_id: 7,
              accepted_count: 0,
              declined_count: 1,
              my_response_status: "DECLINED",
            },
          ],
        ]);

      const result = await respondToActivity(7, 15, "DECLINED");

      expect(db.execute).toHaveBeenNthCalledWith(
        2,
        expect.stringContaining("UPDATE esd_activity_participant"),
        ["DECLINED", 7, 15]
      );
      expect(result.my_response_status).toBe("DECLINED");
    });

    it("falls back to update when insert hits ER_DUP_ENTRY", async () => {
      const dupError = new Error("Duplicate entry");
      dupError.code = "ER_DUP_ENTRY";

      db.execute
        .mockResolvedValueOnce([[]])
        .mockRejectedValueOnce(dupError)
        .mockResolvedValueOnce([{ affectedRows: 1 }])
        .mockResolvedValueOnce([
          [
            {
              activity_id: 7,
              accepted_count: 1,
              declined_count: 0,
              my_response_status: "ACCEPTED",
            },
          ],
        ]);

      const result = await respondToActivity(7, 15, "ACCEPTED");

      expect(db.execute).toHaveBeenNthCalledWith(
        3,
        expect.stringContaining("UPDATE esd_activity_participant"),
        ["ACCEPTED", 7, 15]
      );
      expect(result.my_response_status).toBe("ACCEPTED");
    });
  });
});
