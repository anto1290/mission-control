import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  // 1 Org, 3 Dept, 12 Employee, full hierarchy
  const org = await prisma.organization.upsert({
    where: { code: 'noi' },
    update: {},
    create: {
      code: 'noi',
      name: 'Nous Company',
      departments: {
        create: [
          { code: 'exec', name: 'Executive' },
          { code: 'mgmt', name: 'Management' },
          { code: 'eng', name: 'Engineering' },
          { code: 'qa', name: 'Quality' },
          { code: 'sec', name: 'Security' },
        ] },
    },
    include: { departments: true }
  });
  const exec = org.departments.find(d => d.code==='exec');
  const mgmt = org.departments.find(d => d.code==='mgmt');
  const eng = org.departments.find(d => d.code==='eng');
  const qa = org.departments.find(d => d.code==='qa');
  const sec = org.departments.find(d => d.code==='sec');
  // CTO
  const cto = await prisma.employee.create({
    data: {
      employeeCode: 'cto', displayName: 'CTO', role: 'CTO', departmentId: exec.id
    }
  });
  // Manager
  const pm = await prisma.employee.create({
    data: { employeeCode: 'pm', displayName: 'Project Manager', role: 'Project Manager', departmentId: mgmt.id, reportsToId: cto.id }
  });
  const prod = await prisma.employee.create({
    data: { employeeCode: 'prod', displayName: 'Product Manager', role: 'Product Manager', departmentId: mgmt.id, reportsToId: cto.id }
  });
  const ba = await prisma.employee.create({
    data: { employeeCode: 'ba', displayName: 'Business Analyst', role: 'Business Analyst', departmentId: mgmt.id, reportsToId: pm.id }
  });
  const sa = await prisma.employee.create({
    data: { employeeCode: 'sa', displayName: 'Solution Architect', role: 'Solution Architect', departmentId: mgmt.id, reportsToId: pm.id }
  });
  const ux = await prisma.employee.create({
    data: { employeeCode: 'ux', displayName: 'UI/UX Designer', role: 'UI/UX Designer', departmentId: mgmt.id, reportsToId: prod.id }
  });
  // Eng
  const be = await prisma.employee.create({ data: { employeeCode: 'be', displayName: 'Backend Engineer', role: 'Backend Engineer', departmentId: eng.id, reportsToId: sa.id } });
  const fe = await prisma.employee.create({ data: { employeeCode: 'fe', displayName: 'Frontend Engineer', role: 'Frontend Engineer', departmentId: eng.id, reportsToId: sa.id } });
  const me = await prisma.employee.create({ data: { employeeCode: 'me', displayName: 'Mobile Engineer', role: 'Mobile Engineer', departmentId: eng.id, reportsToId: sa.id } });
  // QA/Sec
  const qaeng = await prisma.employee.create({ data: { employeeCode: 'qa', displayName: 'QA Engineer', role: 'QA Engineer', departmentId: qa.id, reportsToId: pm.id } });
  const devsec = await prisma.employee.create({ data: { employeeCode: 'secops', displayName: 'DevSecOps Engineer', role: 'DevSecOps Engineer', departmentId: sec.id, reportsToId: cto.id } });
  const soce = await prisma.employee.create({ data: { employeeCode: 'soc', displayName: 'SOC Audit Engineer', role: 'SOC Audit Engineer', departmentId: sec.id, reportsToId: cto.id } });
}
main().catch(e=>{console.error(e);process.exit(1)}).finally(()=>prisma.$disconnect());