// Temporary lecturer records. They reset when the server restarts.

const lecturers = [
  {
    id: 1,
    name: "John Doe",
    email: "john@academy.edu",
    groups: "JS-02, JS-03",
    classes: 4,
    status: "Active",
  },
  {
    id: 2,
    name: "Anna Smith",
    email: "anna@academy.edu",
    groups: "DB-01",
    classes: 3,
    status: "Active",
  },
  {
    id: 3,
    name: "David Brown",
    email: "david@academy.edu",
    groups: "JS-03",
    classes: 2,
    status: "Active",
  },
];

let nextLecturerId = 4;

function getNextLecturerId() {
  const id = nextLecturerId;
  nextLecturerId += 1;
  return id;
}

module.exports = { lecturers, getNextLecturerId };
