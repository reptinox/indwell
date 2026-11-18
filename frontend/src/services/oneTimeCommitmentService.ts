export type OneTimeCommitment = {
  id: number;
  name: string;
  date: string;
  startTime: string;
  endTime: string;
  timeZoneId: string;
};

export type OneTimeCommitmentRequest = Omit<
  OneTimeCommitment,
  "id" | "timeZoneId"
>;

const endpoint = "/api/one-time-commitments";

export async function getOneTimeCommitments(): Promise<OneTimeCommitment[]> {
  const response = await fetch(endpoint, {
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error("Unable to load one-time commitments.");
  }

  return response.json();
}

export async function createOneTimeCommitment(
  commitment: OneTimeCommitmentRequest,
): Promise<OneTimeCommitment> {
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
    const data = await response.json().catch(() => null);

    throw new Error(
      typeof data?.message === "string"
        ? data.message
        : "Unable to save commitment. Please try again.",
    );
  }

  return response.json();
}

export async function updateOneTimeCommitment(
  id: number,
  commitment: OneTimeCommitmentRequest,
): Promise<OneTimeCommitment> {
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
    const data = await response.json().catch(() => null);

    throw new Error(
      typeof data?.message === "string"
        ? data.message
        : "Unable to save commitment. Please try again.",
    );
  }

  return response.json();
}

export async function deleteOneTimeCommitment(id: number): Promise<void> {
  const response = await fetch(`${endpoint}/${id}`, {
    method: "DELETE",
    credentials: "include",
    headers: {
      "X-Indwell-Request": "1",
    },
  });

  if (!response.ok) {
    throw new Error("Unable to delete one-time commitment.");
  }
}
