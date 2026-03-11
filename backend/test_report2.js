const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function test() {
  const users = await prisma.user.findMany({ select: { id: true, name: true, empCode: true } });
  const categories = await prisma.category.findMany({ select: { id: true, name: true }, orderBy: { id: 'asc' } });

  const userIds = users.map(u => u.id);
  const sales = await prisma.sale.findMany({
    where: {
      status: { not: 'cancelled' },
      salesmanId: { in: userIds }
    },
    select: {
      id: true, invoiceNumber: true, isReturn: true, salesmanId: true,
      items: { select: { productId: true, total: true, netWeight: true, product: { select: { categoryId: true } } } }
    }
  });

  const reportMap = {};
  users.forEach(u => {
    reportMap[u.id] = { salesmanId: u.id, salesmanName: u.name, empCode: u.empCode || '', categories: {} };
    categories.forEach(c => {
      reportMap[u.id].categories[c.id] = { name: c.name, salesWt: 0, returnWt: 0, netSaleWt: 0, salesAmt: 0, returnAmt: 0, netSaleAmt: 0, billSet: new Set() };
    });
  });

  sales.forEach(sale => {
    const sId = sale.salesmanId;
    const isReturn = sale.isReturn;
    sale.items.forEach(item => {
      const cId = item.product?.categoryId;
      if (cId && reportMap[sId] && reportMap[sId].categories[cId]) {
        const catData = reportMap[sId].categories[cId];
        const wt = parseFloat(item.netWeight) || 0;
        const amt = parseFloat(item.total) || 0;
        if (!isReturn) { catData.salesWt += wt; catData.salesAmt += amt; catData.billSet.add(`S-${sale.id}`); }
        else { catData.returnWt += wt; catData.returnAmt += amt; catData.billSet.add(`R-${sale.id}`); }
      }
    });
  });

  const finalReport = Object.values(reportMap).map(rm => {
    const catsMap = {};
    Object.keys(rm.categories).forEach(cId => {
      const cd = rm.categories[cId];
      catsMap[cId] = { name: cd.name, salesWt: cd.salesWt, returnWt: cd.returnWt, netSaleWt: cd.salesWt - cd.returnWt, salesAmt: cd.salesAmt, returnAmt: cd.returnAmt, netSaleAmt: cd.salesAmt - cd.returnAmt, bills: cd.billSet.size };
    });
    return { salesmanId: rm.salesmanId, salesmanName: rm.salesmanName, empCode: rm.empCode, categories: catsMap };
  });

  console.log("Categories Length:", categories.length);
  console.log("Data Length:", finalReport.length);
  if (finalReport.length > 0 && categories.length > 0) {
    console.log(JSON.stringify(finalReport[0], null, 2));
  }
}
test().finally(() => prisma.$disconnect());
