import { prisma } from "../lib/prisma.js";

export const DEMO_MATCH_ID = "demo";

export const teams: Record<string, string[]> = {
  India: [
    "Arjun Sharma", "Rohan Verma", "Aditya Singh",
    "Kunal Mehta", "Rahul Joshi", "Dev Patel",
    "Vikram Rao", "Aman Yadav", "Kabir Khan",
    "Neel Kumar", "Ishaan Das",
  ],
  Australia: [
    "Jack Wilson", "Liam Harris", "Oliver Clark",
    "Noah Taylor", "Ethan Brown", "Lucas Martin",
    "James White", "Henry Scott", "Leo Walker",
    "Charlie King", "William Moore",
  ],
};

export function getTeam(name: string): string[] {
  const players = teams[name];

  if (!players) {
    throw new Error(`Unknown team: ${name}`);
  }

  return players;
}

export async function initializeDemoMatch() {
  return prisma.match.upsert({
    where: { id: DEMO_MATCH_ID },
    update: {},
    create: {
      id: DEMO_MATCH_ID,
      teamA: "India",
      teamB: "Australia",
      innings: {
        create: {
          number: 1,
          battingTeam: "India",
          bowlingTeam: "Australia",
          striker: teams.India[0],
          nonStriker: teams.India[1],
        },
      },
    },
  });
}