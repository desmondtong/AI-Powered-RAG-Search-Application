import { connection } from "next/server";
import { isPublicDemo } from "../workspace/constants";
import { gapInterviewLimits, gapInterviewTtlSeconds, gapInterviewsEnabled } from "./config";

export interface InterviewOffer {
  maxRequirements: number;
  expiryDays: number;
}

/** What the pages need to offer interviews, or null while they are off. Read per request: the setting is not known at build time. */
export async function interviewOffer(): Promise<InterviewOffer | null> {
  await connection();
  if (!gapInterviewsEnabled()) return null;
  return { maxRequirements: gapInterviewLimits(isPublicDemo()).requirements, expiryDays: Math.round(gapInterviewTtlSeconds() / 86_400) };
}
