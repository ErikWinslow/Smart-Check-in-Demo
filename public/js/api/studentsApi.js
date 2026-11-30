// This file sends requests from the website to the Express REST API.

async function sendRequest(url, options = {}) {
  const response = await fetch(url, options);
  const data = await response.json();

  // Turn an unsuccessful HTTP response into a readable JavaScript error.
  if (!response.ok) {
    throw new Error(data.message || "Something went wrong.");
  }

  return data;
}

const StudentApi = {
  // GET /api/students
  getAll() {
    return sendRequest("/api/students");
  },

  // POST /api/students
  create(student) {
    return sendRequest("/api/students", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(student),
    });
  },

  // PATCH /api/students/:id
  update(id, changes) {
    return sendRequest(`/api/students/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(changes),
    });
  },

  // DELETE /api/students/:id
  remove(id) {
    return sendRequest(`/api/students/${id}`, {
      method: "DELETE",
    });
  },
};

// app.js uses StudentApi to work with student records.
window.StudentApi = StudentApi;
