export async function provisionTestWorkshop(call, tokens, { name, workshopName, email, password }, role = 'OWNER') {
  if (!tokens.ADMIN) {
    const { PLATFORM_ADMIN_EMAIL: adminEmail, PLATFORM_ADMIN_PASSWORD: adminPassword } = process.env;
    if (!adminEmail || !adminPassword) throw new Error('Set PLATFORM_ADMIN_EMAIL and PLATFORM_ADMIN_PASSWORD for the isolated test API.');
    const admin = await call('POST', '/auth/login', { email: adminEmail, password: adminPassword }, 'ANON');
    tokens.ADMIN = admin.token;
  }
  const { workshop } = await call('POST', '/admin/workshops', { name: workshopName }, 'ADMIN', 201);
  await call('POST', '/admin/users', { email, password, full_name: name, role: 'OWNER', workshop_id: workshop.id }, 'ADMIN', 201);
  const owner = await call('POST', '/auth/login', { email, password }, 'ANON');
  tokens[role] = owner.token;
  await call('PUT', '/workshop', { settings: { accountingEnabled: true, accountingRegime: 'TT133', taxMethod: 'VAT_CREDIT' } }, role);
  return owner;
}
