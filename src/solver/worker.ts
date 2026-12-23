// Runs the solver on a background thread, so thinking never holds up the animation (ADR-0003).

import { chooseMove } from ".";
import type { Answer, Question } from "./client";

self.onmessage = ({ data }: MessageEvent<Question>) => {
  const answer: Answer = { id: data.id, direction: chooseMove(data.state) };
  self.postMessage(answer);
};
