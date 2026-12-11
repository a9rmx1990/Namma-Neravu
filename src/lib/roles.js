/** Landing route for a role. */
export const homeFor = (role) => ({ ngo_staff: '/ngo', admin: '/admin/ngos' }[role] ?? '/explore');
