export type WeeklyCommitment = {
  id: number;
  name: string;
  daysOfWeek: number[];
  startTime: string;
  endTime: string;
};

export type WeeklyCommitmentRequest = Omit<WeeklyCommitment, "id">;

const endpoint = "/api/weekly-commitments";

export async function getWeeklyCommitments(): Promise<WeeklyCommitment[]> {
  const response = await fetch(endpoint, {
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error("Unable to load weekly commitments.");
  }

  return response.json();
}

export async function createWeeklyCommitment(
  commitment: WeeklyCommitmentRequest,
): Promise<WeeklyCommitment> {
  const response = await fetch(endpoint, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "X-Indwell-Request": "1",
    },
    body: JSON.stringify(commitment),
  });

  if (!response.ok) {
    throw new Error("Unable to create weekly commitment.");
  }

  return response.json();
}

export async function updateWeeklyCommitment(
  id: number,
  commitment: WeeklyCommitmentRequest,
): Promise<WeeklyCommitment> {
  const response = await fetch(`${endpoint}/${id}`, {
    method: "PUT",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "X-Indwell-Request": "1",
    },
    body: JSON.stringify(commitment),
  });

  if (!response.ok) {
    throw new Error("Unable to update weekly commitment.");
  }

  return response.json();
}

export async function deleteWeeklyCommitment(id: number): Promise<void> {
  const response = await fetch(`${endpoint}/${id}`, {
    method: "DELETE",
    credentials: "include",
    headers: {
      "X-Indwell-Request": "1",
    },
  });

  if (!response.ok) {
    throw new Error("Unable to delete weekly commitment.");
  }
}
