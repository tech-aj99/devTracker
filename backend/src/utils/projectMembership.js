const isProjectParticipant = (project, userId) => {
  const id = userId.toString().toLowerCase();
  const ownerId = (project.owner?._id || project.owner).toString().toLowerCase();
  if (ownerId === id) return true;
  return project.members.some(
    (member) => (member?._id || member).toString().toLowerCase() === id
  );
};

module.exports = isProjectParticipant;
