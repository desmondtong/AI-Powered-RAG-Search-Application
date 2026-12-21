import { handleJdFitRequest } from "../../lib/jdFit/http";
import { withDemoErrorRecording } from "../../lib/workspace";

export const POST = withDemoErrorRecording("fit_check", (req: Request) => handleJdFitRequest(req));
