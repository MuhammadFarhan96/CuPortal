export const demoWorkspacePath = 'demoWorkspaces/academic';
export const demoIdentities = {
  admin: 'admin@example.test',
  exam: 'exam@example.test',
  departmentHead: 'head@example.test',
  faculty: 'faculty@example.test',
  student: 'fa24-bcs-018@cuiatk.edu.pk',
};

export const demoUid = (role) => 'cuportal-demo-' + role;

export function demoRole(user, claims) {
  const role = claims?.cuportalDemoRole;
  const canonical = demoUid(role);
  return claims?.cuportalDemo === true && Object.hasOwn(demoIdentities, role) &&
    (role === 'student' ? claims.cuportalDemoProfileUid === canonical : user?.uid === canonical) &&
    user?.email?.toLowerCase() === demoIdentities[role] ? role : null;
}
