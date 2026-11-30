// This file sends requests from the website to the Groups REST API.

async function sendGroupRequest(url, options = {}) {
  const response = await fetch(url, options);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Could not complete the groups request.");
  }

  return data;
}

const GroupApi = {
  // GET /api/groups
  getAll() {
    return sendGroupRequest("/api/groups");
  },

  // GET /api/groups/:id
  getById(id) {
    return sendGroupRequest(`/api/groups/${id}`);
  },

  // POST /api/groups
  create(group) {
    return sendGroupRequest("/api/groups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(group),
    });
  },

  // PATCH /api/groups/:id
  update(id, changes) {
    return sendGroupRequest(`/api/groups/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(changes),
    });
  },

  // DELETE /api/groups/:id
  remove(id) {
    return sendGroupRequest(`/api/groups/${id}`, {
      method: "DELETE",
    });
  },
};

window.GroupApi = GroupApi;
