// This is our temporary storage instead of a database.
// The list resets to these examples every time the server restarts.

const students = [
  {
    id: 1,
    name: "Alex Morgan",
    studentId: "ST-102",
    group: "JS-02",
    email: "alex@student.academy",
    status: "Active",
  },
  {
    id: 2,
    name: "Emily Carter",
    studentId: "ST-108",
    group: "JS-02",
    email: "emily@student.academy",
    status: "Active",
  },
  {
    id: 3,
    name: "Daniel Smith",
    studentId: "ST-115",
    group: "JS-02",
    email: "daniel@student.academy",
    status: "Active",
  },
  {
    id: 4,
    name: "Sarah Wilson",
    studentId: "ST-121",
    group: "JS-02",
    email: "sarah@student.academy",
    status: "Active",
  },
  {
    id: 5,
    name: "Michael Brown",
    studentId: "ST-126",
    group: "JS-02",
    email: "michael@student.academy",
    status: "Active",
  },
];

// The next new student will receive this ID.
let nextStudentId = 6;

function getNextStudentId() {
  const id = nextStudentId;
  nextStudentId += 1;
  return id;
}

module.exports = {
  students,
  getNextStudentId,
};
