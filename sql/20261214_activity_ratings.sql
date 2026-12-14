-- HOD star rating for completed activities (tasks).
-- DRAFT for the TPPL.Api database. Not applied anywhere.
--
-- The TPPL.Api source is not in this repository, so this adds a separate
-- table keyed by the activity id the frontend sends to PUT /activities/{id},
-- instead of altering the existing activities table by a guessed name.
-- Written for SQL Server (the production stack is Windows/IIS); adjust the
-- types if TPPL.Api uses another database.
--
-- Rules the API must enforce (they mirror src/lib/departmentTasks.js rateTask):
--   * only a Dept Head of the activity's own department may rate it
--   * only when the activity status is 'Done'
--   * stars is a whole number from 1 to 5
--     1 = Done, but not that good, 2 = Fair, 3 = Good, 4 = Very good,
--     5 = Excellent, best work
--   * when the activity moves out of 'Done', delete its rating row

IF OBJECT_ID(N'dbo.ActivityRatings', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.ActivityRatings (
    ActivityId   NVARCHAR(100) NOT NULL CONSTRAINT PK_ActivityRatings PRIMARY KEY,
    Stars        TINYINT       NOT NULL CONSTRAINT CK_ActivityRatings_Stars CHECK (Stars BETWEEN 1 AND 5),
    RatedBy      NVARCHAR(100) NOT NULL,
    RatedAt      DATETIME2(0)  NOT NULL CONSTRAINT DF_ActivityRatings_RatedAt DEFAULT SYSUTCDATETIME()
  );
END;
GO

-- Rollback:
-- DROP TABLE IF EXISTS dbo.ActivityRatings;
