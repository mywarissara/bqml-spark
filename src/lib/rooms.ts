export interface HackathonRoom {
  accessId: string;
  projectId: string;
  datasetName: string;
  clientEmail: string;
  privateKey: string;
  useCase: string;
  trainingTable: string;
  evaluationTable: string;
  industry: string;
  type: string;
}

// Persist the room state globally during development hot-reloads
const globalRef = global as unknown as { rooms?: Record<string, HackathonRoom> };
export const rooms = globalRef.rooms || {};

if (process.env.NODE_ENV !== "production") {
  globalRef.rooms = rooms;
}
