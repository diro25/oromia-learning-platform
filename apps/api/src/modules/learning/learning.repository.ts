import {
  StudyActivityType,
  TopicProgressStatus
} from "../../generated/prisma/enums.js";
import type { PrismaClient } from "../../generated/prisma/client.js";

export type SubjectSummary = {
  id: string;
  code: string;
  grade: number;
  nameOm: string;
  nameEn: string;
  nameAm: string;
  isVerifiedOeb: boolean;
  unitCount: number;
  topicCount: number;
  completedTopics: number;
};

export type SubjectDetails = {
  id: string;
  code: string;
  grade: number;
  nameOm: string;
  nameEn: string;
  nameAm: string;
  isVerifiedOeb: boolean;
  units: Array<{
    id: string;
    unitNumber: number;
    titleOm: string | null;
    titleEn: string;
    titleAm: string | null;
    sourceBookTitle: string | null;
    topics: Array<{
      id: string;
      orderIndex: number;
      titleOm: string | null;
      titleEn: string;
      titleAm: string | null;
      progress: {
        status: TopicProgressStatus;
        lastVisitedAt: Date;
        completedAt: Date | null;
      } | null;
    }>;
  }>;
};

export type TopicProgressResult = {
  id: string;
  userId: string;
  topicId: string;
  status: TopicProgressStatus;
  lastVisitedAt: Date;
  completedAt: Date | null;
};

export type RecentStudyActivity = {
  id: string;
  activityType: StudyActivityType;
  durationMinutes: number;
  createdAt: Date;
  subject: { nameOm: string; nameEn: string; nameAm: string };
  topic: {
    titleOm: string | null;
    titleEn: string;
    titleAm: string | null;
  } | null;
};

export type DashboardData = {
  student: {
    username: string;
    status: string;
    grade: number;
    preferredLanguage: string;
  };
  dailyGoal: {
    targetMinutes: number;
    completedMinutesToday: number;
  };
  continueLearning: {
    subjectId: string;
    subjectNameOm: string;
    subjectNameEn: string;
    subjectNameAm: string;
    topicId: string;
    topicTitleOm: string | null;
    topicTitleEn: string;
    topicTitleAm: string | null;
    status: TopicProgressStatus;
  } | null;
  subjects: SubjectSummary[];
  recentActivities: RecentStudyActivity[];
};

export interface LearningRepository {
  getStudentGrade(userId: string): Promise<number | null>;
  listSubjects(userId: string, grade: number): Promise<SubjectSummary[]>;
  getSubject(
    userId: string,
    subjectId: string
  ): Promise<SubjectDetails | null>;
  recordTopicProgress(
    userId: string,
    topicId: string,
    status: TopicProgressStatus,
    durationMinutes: number
  ): Promise<TopicProgressResult | null>;
  getDashboard(userId: string): Promise<DashboardData | null>;
}

type SubjectWithProgress = {
  id: string;
  code: string;
  grade: number;
  nameOm: string;
  nameEn: string;
  nameAm: string;
  isVerifiedOeb: boolean;
  units: Array<{
    topics: Array<{
      progresses: Array<{ status: TopicProgressStatus }>;
    }>;
  }>;
};

function summarizeSubject(subject: SubjectWithProgress): SubjectSummary {
  const topics = subject.units.flatMap((unit) => unit.topics);

  return {
    id: subject.id,
    code: subject.code,
    grade: subject.grade,
    nameOm: subject.nameOm,
    nameEn: subject.nameEn,
    nameAm: subject.nameAm,
    isVerifiedOeb: subject.isVerifiedOeb,
    unitCount: subject.units.length,
    topicCount: topics.length,
    completedTopics: topics.filter(
      (topic) => topic.progresses[0]?.status === TopicProgressStatus.COMPLETED
    ).length
  };
}

function ethiopianDayStart(now: Date): Date {
  const ethiopianTimeOffsetMs = 3 * 60 * 60 * 1000;
  const ethiopianMidnight = new Date(now.getTime() + ethiopianTimeOffsetMs);
  ethiopianMidnight.setUTCHours(0, 0, 0, 0);
  return new Date(ethiopianMidnight.getTime() - ethiopianTimeOffsetMs);
}

export class PrismaLearningRepository implements LearningRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async getStudentGrade(userId: string): Promise<number | null> {
    const profile = await this.prisma.studentProfile.findUnique({
      where: { userId },
      select: { grade: true }
    });

    return profile?.grade ?? null;
  }

  async listSubjects(
    userId: string,
    grade: number
  ): Promise<SubjectSummary[]> {
    const subjects = await this.prisma.subject.findMany({
      where: { grade, isVerifiedOeb: true },
      orderBy: { sortOrder: "asc" },
      include: {
        units: {
          include: {
            topics: {
              include: {
                progresses: {
                  where: { userId },
                  select: { status: true }
                }
              }
            }
          }
        }
      }
    });

    return subjects.map(summarizeSubject);
  }

  async getSubject(
    userId: string,
    subjectId: string
  ): Promise<SubjectDetails | null> {
    const subject = await this.prisma.subject.findFirst({
      where: { id: subjectId, isVerifiedOeb: true },
      include: {
        units: {
          orderBy: { unitNumber: "asc" },
          include: {
            topics: {
              orderBy: { orderIndex: "asc" },
              include: {
                progresses: {
                  where: { userId },
                  select: {
                    status: true,
                    lastVisitedAt: true,
                    completedAt: true
                  }
                }
              }
            }
          }
        }
      }
    });

    if (!subject) {
      return null;
    }

    return {
      id: subject.id,
      code: subject.code,
      grade: subject.grade,
      nameOm: subject.nameOm,
      nameEn: subject.nameEn,
      nameAm: subject.nameAm,
      isVerifiedOeb: subject.isVerifiedOeb,
      units: subject.units.map((unit) => ({
        id: unit.id,
        unitNumber: unit.unitNumber,
        titleOm: unit.titleOm,
        titleEn: unit.titleEn,
        titleAm: unit.titleAm,
        sourceBookTitle: unit.sourceBookTitle,
        topics: unit.topics.map((topic) => ({
          id: topic.id,
          orderIndex: topic.orderIndex,
          titleOm: topic.titleOm,
          titleEn: topic.titleEn,
          titleAm: topic.titleAm,
          progress: topic.progresses[0] ?? null
        }))
      }))
    };
  }

  async recordTopicProgress(
    userId: string,
    topicId: string,
    status: TopicProgressStatus,
    durationMinutes: number
  ): Promise<TopicProgressResult | null> {
    return this.prisma.$transaction(async (transaction) => {
      const [profile, topic] = await Promise.all([
        transaction.studentProfile.findUnique({
          where: { userId },
          select: { grade: true }
        }),
        transaction.curriculumTopic.findUnique({
          where: { id: topicId },
          include: { unit: { include: { subject: true } } }
        })
      ]);

      if (
        !profile ||
        !topic ||
        topic.unit.subject.grade !== profile.grade ||
        !topic.unit.subject.isVerifiedOeb
      ) {
        return null;
      }

      const now = new Date();
      const progress = await transaction.studentTopicProgress.upsert({
        where: { userId_topicId: { userId, topicId } },
        update: {
          status,
          lastVisitedAt: now,
          completedAt:
            status === TopicProgressStatus.COMPLETED ? now : null
        },
        create: {
          userId,
          topicId,
          status,
          lastVisitedAt: now,
          completedAt:
            status === TopicProgressStatus.COMPLETED ? now : null
        }
      });

      await transaction.studyActivityLog.create({
        data: {
          userId,
          subjectId: topic.unit.subjectId,
          topicId,
          activityType:
            status === TopicProgressStatus.COMPLETED
              ? StudyActivityType.TOPIC_COMPLETED
              : StudyActivityType.TOPIC_STUDIED,
          durationMinutes
        }
      });

      return progress;
    });
  }

  async getDashboard(userId: string): Promise<DashboardData | null> {
    const account = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        username: true,
        status: true,
        studentProfile: {
          select: {
            grade: true,
            preferredLanguage: true,
            dailyGoalMinutes: true
          }
        }
      }
    });

    if (!account?.studentProfile) {
      return null;
    }

    const todayStart = ethiopianDayStart(new Date());
    const [subjects, todayActivity, recentActivities, lastProgress] =
      await Promise.all([
        this.listSubjects(userId, account.studentProfile.grade),
        this.prisma.studyActivityLog.aggregate({
          where: { userId, createdAt: { gte: todayStart } },
          _sum: { durationMinutes: true }
        }),
        this.prisma.studyActivityLog.findMany({
          where: { userId },
          orderBy: { createdAt: "desc" },
          take: 5,
          select: {
            id: true,
            activityType: true,
            durationMinutes: true,
            createdAt: true,
            subject: { select: { nameOm: true, nameEn: true, nameAm: true } },
            topic: {
              select: { titleOm: true, titleEn: true, titleAm: true }
            }
          }
        }),
        this.prisma.studentTopicProgress.findFirst({
          where: { userId },
          orderBy: { lastVisitedAt: "desc" },
          include: {
            topic: {
              include: {
                unit: { include: { subject: true } }
              }
            }
          }
        })
      ]);

    const lastTopic = lastProgress?.topic;
    const lastSubject = lastTopic?.unit.subject;

    return {
      student: {
        username: account.username,
        status: account.status,
        grade: account.studentProfile.grade,
        preferredLanguage: account.studentProfile.preferredLanguage
      },
      dailyGoal: {
        targetMinutes: account.studentProfile.dailyGoalMinutes,
        completedMinutesToday: todayActivity._sum.durationMinutes ?? 0
      },
      continueLearning:
        lastTopic && lastSubject
          ? {
              subjectId: lastSubject.id,
              subjectNameOm: lastSubject.nameOm,
              subjectNameEn: lastSubject.nameEn,
              subjectNameAm: lastSubject.nameAm,
              topicId: lastTopic.id,
              topicTitleOm: lastTopic.titleOm,
              topicTitleEn: lastTopic.titleEn,
              topicTitleAm: lastTopic.titleAm,
              status: lastProgress.status
            }
          : null,
      subjects,
      recentActivities
    };
  }
}
