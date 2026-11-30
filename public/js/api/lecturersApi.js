// This file sends requests from the website to the Lecturers REST API.

async function sendLecturerRequest(url, options = {}) {
  const response = await fetch(url, options);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Could not complete the lecturer request.");
  }

  return data;
}

const LecturerApi = {
  // GET /api/lecturers
  getAll() {
    return sendLecturerRequest("/api/lecturers");
  },

  // GET /api/lecturers/:id
  getById(id) {
    return sendLecturerRequest(`/api/lecturers/${id}`);
  },

  // POST /api/lecturers
  create(lecturer) {
    return sendLecturerRequest("/api/lecturers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(lecturer),
    });
  },

  // PATCH /api/lecturers/:id
  update(id, changes) {
    return sendLecturerRequest(`/api/lecturers/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(changes),
    });
  },

  // DELETE /api/lecturers/:id
  remove(id) {
    return sendLecturerRequest(`/api/lecturers/${id}`, {
      method: "DELETE",
    });
  },
};

window.LecturerApi = LecturerApi;
