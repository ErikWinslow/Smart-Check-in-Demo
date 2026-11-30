// Temporary groups storage. The data resets when the server restarts.

const groups = [
  {
    id: 1,
    groupId: "JS-02",
    program: "JavaScript Fundamentals",
    studentCount: 24,
    lecturer: "John Doe",
    status: "Active",
  },
  {
    id: 2,
    groupId: "DB-01",
    program: "Database Development",
    studentCount: 18,
    lecturer: "Anna Smith",
    status: "Active",
  },
  {
    id: 3,
    groupId: "JS-03",
    program: "JavaScript Advanced",
    studentCount: 20,
    lecturer: "David Brown",
    status: "Active",
  },
];

let nextGroupId = 4;

function getNextGroupId() {
  const id = nextGroupId;
  nextGroupId += 1;
  return id;
}

module.exports = {
  groups,
  getNextGroupId,
};
