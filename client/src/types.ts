// Types that describe the JSON the API sends us.

export type RequestStatus = "pending" | "accepted" | "declined" | "cancelled" | "completed";

/** The logged-in user (includes private fields). */
export interface Me {
  id: number;
  name: string;
  username: string;
  bio: string;
  contact: string;
  credits: number; // total balance
  availableCredits: number; // balance minus credits promised to open requests
  createdAt: string;
}

export interface Skill {
  id: number;
  title: string;
  description: string;
  category: string;
  createdAt: string;
  userId: number;
  teacherName: string;
}

export interface PublicProfile {
  id: number;
  name: string;
  bio: string;
  createdAt: string;
  lessonsTaught: number;
  averageRating: number | null;
}

export interface Review {
  id: number;
  rating: number | null;
  review: string;
  skillTitle: string;
  learnerName: string;
  createdAt: string;
}

export interface LessonRequest {
  id: number;
  skillId: number | null;
  skillTitle: string;
  learnerId: number;
  learnerName: string;
  teacherId: number;
  teacherName: string;
  learnerContact: string; // empty unless the request is accepted
  teacherContact: string;
  message: string;
  proposedTime: string;
  status: RequestStatus;
  cancelRequested: number; // 1 = the learner asked to cancel and the teacher has not answered yet
  taughtAt: string | null; // when the teacher marked the lesson as taught
  disputed: number; // 1 = the learner said the lesson did not happen
  autoConfirmAt: string | null; // when the credit moves by itself (null = no countdown running)
  rating: number | null;
  review: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreditTransaction {
  id: number;
  amount: number;
  reason: string;
  createdAt: string;
}
