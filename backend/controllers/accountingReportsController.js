const prisma = require('../utils/prismaClient');
const { calculateLedgerBalance } = require('./accountingController');
const fs = require('fs');

const logDebug = (msg) => {
  const logMsg = `[${new Date().toISOString()}] ${msg}\n`;
  fs.appendFileSync('debug_accounting.log', logMsg);
};

// ==================== TRIAL BALANCE ====================

// Helper: Fetch movements for ALL ledgers, grouped by Branch
// Returns map: ledgerId -> { total: { debit, credit }, branches: { branchId: { debit, credit } } }
const fetchLedgerMovements = async (startDate, endDate) => {
  // Date Filters
  const startExpr = startDate ? `AND v."date" >= '${startDate.toISOString()}'` : '';
  const endExpr = endDate ? `AND v."date" <= '${endDate.toISOString()}'` : '';

  // 1. Debits
  const debits = await prisma.$queryRawUnsafe(`
    SELECT je."debitLedgerId" as id, v."branchId", 
           SUM(je."amount") as amount,
           SUM(COALESCE(je."grossWeight", 0)) as "grossWeight",
           SUM(COALESCE(je."netWeight", 0)) as "netWeight",
           SUM(COALESCE(je."stoneWeight", 0)) as "stoneWeight",
           SUM(COALESCE(je."pureWeight", 0)) as "pureWeight"
    FROM "JournalEntry" je
    JOIN "Voucher" v ON je."voucherId" = v."id"
    WHERE je."debitLedgerId" IS NOT NULL AND v."status" = 'POSTED' ${startExpr} ${endExpr}
    GROUP BY je."debitLedgerId", v."branchId"
  `);

  // 2. Credits
  const credits = await prisma.$queryRawUnsafe(`
    SELECT je."creditLedgerId" as id, v."branchId", 
           SUM(je."amount") as amount,
           SUM(COALESCE(je."grossWeight", 0)) as "grossWeight",
           SUM(COALESCE(je."netWeight", 0)) as "netWeight",
           SUM(COALESCE(je."stoneWeight", 0)) as "stoneWeight",
           SUM(COALESCE(je."pureWeight", 0)) as "pureWeight"
    FROM "JournalEntry" je
    JOIN "Voucher" v ON je."voucherId" = v."id"
    WHERE je."creditLedgerId" IS NOT NULL AND v."status" = 'POSTED' ${startExpr} ${endExpr}
    GROUP BY je."creditLedgerId", v."branchId"
  `);

  const map = {};

  const process = (rows, type) => {
    rows.forEach(r => {
      const id = r.id;
      const bId = r.branchId || 'null';
      const amt = parseFloat(r.amount || 0);
      const gross = parseFloat(r.grossWeight || 0);
      const net = parseFloat(r.netWeight || 0);
      const stone = parseFloat(r.stoneWeight || 0);
      const pure = parseFloat(r.pureWeight || 0);

      if (!map[id]) map[id] = { 
        total: { debit: 0, credit: 0, grossDebit: 0, grossCredit: 0, netDebit: 0, netCredit: 0, stoneDebit: 0, stoneCredit: 0, pureDebit: 0, pureCredit: 0 }, 
        branches: {} 
      };
      if (!map[id].branches[bId]) map[id].branches[bId] = { 
        debit: 0, credit: 0, grossDebit: 0, grossCredit: 0, netDebit: 0, netCredit: 0, stoneDebit: 0, stoneCredit: 0, pureDebit: 0, pureCredit: 0 
      };

      if (type === 'DEBIT') {
        map[id].total.debit += amt;
        map[id].total.grossDebit += gross;
        map[id].total.netDebit += net;
        map[id].total.stoneDebit += stone;
        map[id].total.pureDebit += pure;
        map[id].branches[bId].debit += amt;
        map[id].branches[bId].grossDebit += gross;
        map[id].branches[bId].netDebit += net;
        map[id].branches[bId].stoneDebit += stone;
        map[id].branches[bId].pureDebit += pure;
      } else {
        map[id].total.credit += amt;
        map[id].total.grossCredit += gross;
        map[id].total.netCredit += net;
        map[id].total.stoneCredit += stone;
        map[id].total.pureCredit += pure;
        map[id].branches[bId].credit += amt;
        map[id].branches[bId].grossCredit += gross;
        map[id].branches[bId].netCredit += net;
        map[id].branches[bId].stoneCredit += stone;
        map[id].branches[bId].pureCredit += pure;
      }
    });
  };

  process(debits, 'DEBIT');
  process(credits, 'CREDIT');

  return map;
};

exports.getTrialBalance = async (req, res) => {
  try {
    let { startDate, endDate, branchId, groupName } = req.query;

    if (req.user && req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
      branchId = req.user.branchId?.toString();
    }

    const start = startDate ? new Date(startDate) : null;
    if (start) start.setHours(0, 0, 0, 0);

    const end = endDate ? new Date(endDate) : new Date();
    end.setHours(23, 59, 59, 999);

    // 0. Fetch Active Branches (For Columns)
    const branchWhere = { isActive: true };
    if (req.user && req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
      branchWhere.id = req.user.branchId;
    }
    const allBranches = await prisma.branch.findMany({
      where: branchWhere,
      select: { id: true, name: true }
    });

    // 1. Find Root Group (if filtering by group)
    let relevantGroupIds = [];
    let rootGroup = null;

    if (groupName && groupName !== 'Primary') {
      rootGroup = await prisma.accountGroup.findFirst({ where: { name: groupName } });
      if (!rootGroup) return res.status(404).json({ error: 'Group not found' });

      // Fetch descendants
      const getAllGroupIds = async (parentId) => {
        const children = await prisma.accountGroup.findMany({ select: { id: true }, where: { parentId } });
        let ids = [parentId];
        for (const child of children) {
          ids = [...ids, ...(await getAllGroupIds(child.id))];
        }
        return ids;
      };
      relevantGroupIds = await getAllGroupIds(rootGroup.id);
    } else {
      // Fetch all groups if no specific root
      const all = await prisma.accountGroup.findMany({ select: { id: true } });
      relevantGroupIds = all.map(g => g.id);
    }

    const groups = await prisma.accountGroup.findMany({
      where: { id: { in: relevantGroupIds } },
      include: { ledgers: true },
      orderBy: { name: 'asc' }
    });

    // 1.1 Fetch All Ledgers with Branch Balances for Opening Calculation
    const allLedgersWithBranches = await prisma.ledger.findMany({
      where: { id: { in: groups.flatMap(g => g.ledgers.map(l => l.id)) } },
      include: { branchBalances: true }
    });
    const ledgerBranchMap = allLedgersWithBranches.reduce((acc, l) => {
      acc[l.id] = l;
      return acc;
    }, {});

    // 2. Fetch Movements (Opening and Period)
    const periodStart = start || new Date(0);
    const openingEnd = new Date(periodStart);
    openingEnd.setMilliseconds(openingEnd.getMilliseconds() - 1);

    const openingMoves = await fetchLedgerMovements(null, openingEnd);
    const periodMoves = await fetchLedgerMovements(periodStart, end);

    // 3. Process Ledgers
    const ledgerBalances = {};
    const allLedgerIds = groups.flatMap(g => g.ledgers.map(l => l.id));
    const targetBranchId = branchId ? parseInt(branchId) : null;

    for (const lId of allLedgerIds) {
      const ledger = ledgerBranchMap[lId];
      // Helper to extract data
      const getStats = (map, id) => {
        const data = map[id];
        if (!data) return { 
          total: { debit: 0, credit: 0, grossDebit: 0, grossCredit: 0, netDebit: 0, netCredit: 0, stoneDebit: 0, stoneCredit: 0, pureDebit: 0, pureCredit: 0 }, 
          branches: {} 
        };

        if (targetBranchId) {
          const bId = targetBranchId.toString();
          const bData = data.branches[bId] || { debit: 0, credit: 0, grossDebit: 0, grossCredit: 0, netDebit: 0, netCredit: 0, stoneDebit: 0, stoneCredit: 0, pureDebit: 0, pureCredit: 0 };
          return { total: bData, branches: { [bId]: bData } };
        }
        return data;
      };

      const opStats = getStats(openingMoves, ledger.id);
      const perStats = getStats(periodMoves, ledger.id);

      const calcBal = (dr, cr, type) => type === 'DEBIT' ? (dr - cr) : (cr - dr);

      // Weight Calculations (Trial Balance) - Include Static Openings
      let staticOp = 0;
      let staticGrossOp = 0;
      let staticNetOp = 0;
      let staticPureOp = 0;
      let staticStoneOp = 0;

      if (targetBranchId) {
        const branchOp = ledger.branchBalances.find(b => b.branchId === targetBranchId);
        if (branchOp) {
          staticOp = (branchOp.balanceType === ledger.balanceType) ? parseFloat(branchOp.openingBalance || 0) : -parseFloat(branchOp.openingBalance || 0);
          staticGrossOp = (branchOp.balanceType === ledger.balanceType) ? parseFloat(branchOp.openingGrossWeight || 0) : -parseFloat(branchOp.openingGrossWeight || 0);
          staticNetOp = (branchOp.balanceType === ledger.balanceType) ? parseFloat(branchOp.openingNetWeight || 0) : -parseFloat(branchOp.openingNetWeight || 0);
          staticPureOp = (branchOp.balanceType === ledger.balanceType) ? parseFloat(branchOp.openingPureWeight || 0) : -parseFloat(branchOp.openingPureWeight || 0);
          staticStoneOp = (branchOp.balanceType === ledger.balanceType) ? parseFloat(branchOp.openingStoneWeight || 0) : -parseFloat(branchOp.openingStoneWeight || 0);
        }
      } else {
        const branchSum = ledger.branchBalances.reduce((acc, bb) => {
          const typeMatch = (bb.balanceType === ledger.balanceType);
          acc.amount += typeMatch ? parseFloat(bb.openingBalance || 0) : -parseFloat(bb.openingBalance || 0);
          acc.gross += typeMatch ? parseFloat(bb.openingGrossWeight || 0) : -parseFloat(bb.openingGrossWeight || 0);
          acc.net += typeMatch ? parseFloat(bb.openingNetWeight || 0) : -parseFloat(bb.openingNetWeight || 0);
          acc.pure += typeMatch ? parseFloat(bb.openingPureWeight || 0) : -parseFloat(bb.openingPureWeight || 0);
          acc.stone += typeMatch ? parseFloat(bb.openingStoneWeight || 0) : -parseFloat(bb.openingStoneWeight || 0);
          return acc;
        }, { amount: 0, gross: 0, net: 0, pure: 0, stone: 0 });

        staticOp = parseFloat(ledger.openingBalance || 0) + branchSum.amount;
        staticGrossOp = parseFloat(ledger.openingGrossWeight || 0) + branchSum.gross;
        staticNetOp = parseFloat(ledger.openingNetWeight || 0) + branchSum.net;
        staticPureOp = parseFloat(ledger.openingPureWeight || 0) + branchSum.pure;
        staticStoneOp = parseFloat(ledger.openingStoneWeight || 0) + branchSum.stone;
      }

      const opBal = staticOp + calcBal(opStats.total.debit, opStats.total.credit, ledger.balanceType);
      const opGross = staticGrossOp + calcBal(opStats.total.grossDebit, opStats.total.grossCredit, ledger.balanceType);
      const opNet = staticNetOp + calcBal(opStats.total.netDebit, opStats.total.netCredit, ledger.balanceType);
      const opPure = staticPureOp + calcBal(opStats.total.pureDebit, opStats.total.pureCredit, ledger.balanceType);
      const opStone = staticStoneOp + calcBal(opStats.total.stoneDebit, opStats.total.stoneCredit, ledger.balanceType);
      const perDr = perStats.total.debit;
      const perCr = perStats.total.credit;
      const clBal = opBal + calcBal(perDr, perCr, ledger.balanceType);

      const clGross = opGross + calcBal(perStats.total.grossDebit, perStats.total.grossCredit, ledger.balanceType);
      const clNet = opNet + calcBal(perStats.total.netDebit, perStats.total.netCredit, ledger.balanceType);
      const clPure = opPure + calcBal(perStats.total.pureDebit, perStats.total.pureCredit, ledger.balanceType);
      const clStone = opStone + calcBal(perStats.total.stoneDebit, perStats.total.stoneCredit, ledger.balanceType);

      // Branch Breakdowns (Closing Balances)
      const branchClosing = {};

      if (!targetBranchId) {
        // Create set of all branch keys involved
        const allKeys = new Set([...Object.keys(opStats.branches), ...Object.keys(perStats.branches), ...ledger.branchBalances.map(b => b.branchId.toString())]);
        allKeys.forEach(k => {
          const bId = parseInt(k);
          const bOpDr = opStats.branches[k]?.debit || 0;
          const bOpCr = opStats.branches[k]?.credit || 0;
          const bPerDr = perStats.branches[k]?.debit || 0;
          const bPerCr = perStats.branches[k]?.credit || 0;

          // Branch static opening
          const bBranchOp = ledger.branchBalances.find(b => b.branchId === bId);
          let bStaticOp = 0;
          if (bBranchOp) {
            bStaticOp = (bBranchOp.balanceType === ledger.balanceType) ? parseFloat(bBranchOp.openingBalance) : -parseFloat(bBranchOp.openingBalance);
          }

          const bOp = bStaticOp + calcBal(bOpDr, bOpCr, ledger.balanceType);
          const bPer = calcBal(bPerDr, bPerCr, ledger.balanceType);
          branchClosing[k] = bOp + bPer;
        });

        // Add global legacy opening to 'null' branch or spread it? 
        // For now, if there's a global legacy opening, we add it back to the total but not necessarily to a specific branch unless it's 'null'.
        if (parseFloat(ledger.openingBalance) !== 0) {
          branchClosing['null'] = (branchClosing['null'] || 0) + parseFloat(ledger.openingBalance);
        }
      } else {
        branchClosing[targetBranchId] = clBal;
      }

      ledgerBalances[ledger.id] = {
        id: ledger.id,
        name: ledger.name,
        ledgerName: ledger.name,
        openingBalance: opBal,
        opening: opBal,
        openingGross: opGross,
        openingNet: opNet,
        openingPure: opPure,
        openingStone: opStone,
        debit: perDr,
        credit: perCr,
        grossDebit: perStats.total.grossDebit,
        grossCredit: perStats.total.grossCredit,
        netDebit: perStats.total.netDebit,
        netCredit: perStats.total.netCredit,
        pureDebit: perStats.total.pureDebit,
        pureCredit: perStats.total.pureCredit,
        stoneDebit: perStats.total.stoneDebit,
        stoneCredit: perStats.total.stoneCredit,
        closingBalance: clBal,
        closing: clBal,
        closingGross: clGross,
        closingNet: clNet,
        closingPure: clPure,
        closingStone: clStone,
        branches: branchClosing,
        type: 'LEDGER',
        groupType: ledger.groupType
      };
    }

    // 4. Build Tree
    const buildTree = (parentId) => {
      const children = groups.filter(g => g.parentId === parentId);

      return children.map(group => {
        const subItems = buildTree(group.id);

        const directLedgers = group.ledgers.map(l => ({
          ...ledgerBalances[l.id],
          groupName: group.name,
          groupType: group.groupType,
          isGroup: false
        }));

        const allChildren = [...subItems, ...directLedgers];

        // Aggregates
        const totalOp = allChildren.reduce((sum, i) => sum + (i.opening || i.openingBalance || 0), 0);
        const totalDr = allChildren.reduce((sum, i) => sum + (i.debit || 0), 0);
        const totalCr = allChildren.reduce((sum, i) => sum + (i.credit || 0), 0);
        const totalCl = allChildren.reduce((sum, i) => sum + (i.closing || i.closingBalance || 0), 0);

        // Branch Aggregates
        const groupBranches = {};
        allBranches.forEach(b => {
          const bId = b.id.toString();
          groupBranches[bId] = allChildren.reduce((sum, i) => {
            const val = (i.branches && i.branches[bId]) ? i.branches[bId] : 0;
            return sum + val;
          }, 0);
        });
        groupBranches['null'] = allChildren.reduce((sum, i) => {
          const val = (i.branches && i.branches['null']) ? i.branches['null'] : 0;
          return sum + val;
        }, 0);

        return {
          id: `group-${group.id}`,
          groupId: group.id,
          name: group.name,
          groupType: group.groupType,
          type: 'GROUP',
          isGroup: true,
          openingBalance: totalOp,
          opening: totalOp,
          debit: totalDr,
          credit: totalCr,
          closingBalance: totalCl,
          closing: totalCl,
          branches: groupBranches,
          children: allChildren.filter(c =>
            Math.abs(c.closing || 0) > 0.01 || c.debit > 0 || c.credit > 0 || Math.abs(c.opening || 0) > 0.01
          )
        };
      }).filter(g =>
        Math.abs(g.closing) > 0.01 || g.debit > 0 || g.credit > 0 || Math.abs(g.opening) > 0.01
      );
    };

    let tree = [];
    // If specific group requested, build specifically
    if (rootGroup) {
      // Determine if rootGroup has parent.
      // If we want detailed tree under rootGroup:
      // We should call buildTree(rootGroup.id) and return it wrapped in rootGroup node constructed manually.

      const children = buildTree(rootGroup.id);
      const directLedgers = rootGroup.ledgers.map(l => ({ ...ledgerBalances[l.id], groupName: rootGroup.name, groupType: rootGroup.groupType, isGroup: false }));
      const allChildren = [...children, ...directLedgers];

      // Aggregate Root
      const totalOp = allChildren.reduce((sum, i) => sum + (i.opening || 0), 0);
      const totalDr = allChildren.reduce((sum, i) => sum + (i.debit || 0), 0);
      const totalCr = allChildren.reduce((sum, i) => sum + (i.credit || 0), 0);
      const totalCl = allChildren.reduce((sum, i) => sum + (i.closing || 0), 0);

      const groupBranches = {};
      allBranches.forEach(b => {
        const bId = b.id.toString();
        groupBranches[bId] = allChildren.reduce((sum, i) => sum + ((i.branches && i.branches[bId]) || 0), 0);
      });

      const rootNode = {
        id: `group-${rootGroup.id}`,
        groupId: rootGroup.id,
        name: rootGroup.name,
        groupType: rootGroup.groupType,
        type: 'GROUP',
        isGroup: true,
        opening: totalOp, debit: totalDr, credit: totalCr, closing: totalCl,
        openingBalance: totalOp, closingBalance: totalCl,
        branches: groupBranches,
        children: allChildren
      };
      tree = [rootNode];
    } else {
      tree = buildTree(null);
    }

    // Calculate Grand Totals
    const totalOpening = tree.reduce((sum, i) => sum + i.openingBalance, 0);
    const totalDebit = tree.reduce((sum, i) => sum + i.debit, 0);
    const totalCredit = tree.reduce((sum, i) => sum + i.credit, 0);
    const totalClosing = tree.reduce((sum, i) => sum + i.closingBalance, 0);

    // Branch Grand Totals
    const branchesTotalClosing = {};
    allBranches.forEach(b => {
      const bId = b.id.toString();
      branchesTotalClosing[bId] = tree.reduce((sum, i) => sum + ((i.branches && i.branches[bId]) || 0), 0);
    });

    res.json({
      branches: allBranches,
      report: tree,
      trialBalance: tree,
      totalOpening,
      totalDebit,
      totalCredit,
      totalClosing,
      branchesTotalClosing,
      balanced: Math.abs(totalDebit - totalCredit) < 2.0
    });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getGroupReport = async (req, res) => {
  try {
    let { startDate, endDate, branchId, groupName } = req.query;

    if (req.user && req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
      branchId = req.user.branchId?.toString();
    }
    logDebug(`getGroupReport called for group: ${groupName}, branch: ${branchId}, start: ${startDate}, end: ${endDate}`);

    if (!groupName) return res.status(400).json({ error: 'Group Name is required' });

    const start = startDate ? new Date(startDate) : null;
    if (start) start.setHours(0, 0, 0, 0);

    const end = endDate ? new Date(endDate) : new Date();
    end.setHours(23, 59, 59, 999);

    // 0. Fetch Active Branches (For Columns)
    const branchWhere = { isActive: true };
    if (req.user && req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
      branchWhere.id = req.user.branchId;
    }
    const allBranches = await prisma.branch.findMany({
      where: branchWhere,
      select: { id: true, name: true }
    });

    // 1. Find Root Group
    logDebug('Finding root group...');
    const rootGroup = await prisma.accountGroup.findFirst({
      where: { name: groupName }
    });
    logDebug(`Root Group found: ${rootGroup ? rootGroup.id : 'NOT FOUND'}`);

    if (!rootGroup) return res.status(404).json({ error: 'Group not found' });

    // 2. Fetch All Descendant Groups and Ledgers
    const getAllGroupIds = async (parentId) => {
      const children = await prisma.accountGroup.findMany({ select: { id: true }, where: { parentId } });
      let ids = [parentId];
      for (const child of children) {
        ids = [...ids, ...(await getAllGroupIds(child.id))];
      }
      return ids;
    };

    const relevantGroupIds = await getAllGroupIds(rootGroup.id);

    const groups = await prisma.accountGroup.findMany({
      where: { id: { in: relevantGroupIds } },
      include: { ledgers: true },
      orderBy: { name: 'asc' }
    });

    // 3. Fetch Movements (Opening and Period)
    const periodStart = start || new Date(0);
    const openingEnd = new Date(periodStart);
    openingEnd.setMilliseconds(openingEnd.getMilliseconds() - 1);

    const openingMoves = await fetchLedgerMovements(null, openingEnd);
    const periodMoves = await fetchLedgerMovements(periodStart, end);

    // 4. Process Ledgers
    const ledgerBalances = {};
    const allLedgers = groups.flatMap(g => g.ledgers);
    const targetBranchId = branchId ? parseInt(branchId) : null;

    for (const ledger of allLedgers) {
      // Helper to extract data
      const getStats = (map, lId) => {
        const data = map[lId];
        if (!data) return { 
          total: { debit: 0, credit: 0, grossDebit: 0, grossCredit: 0, netDebit: 0, netCredit: 0, pureDebit: 0, pureCredit: 0 }, 
          branches: {} 
        };

        if (targetBranchId) {
          const bId = targetBranchId.toString();
          const bData = data.branches[bId] || { debit: 0, credit: 0, grossDebit: 0, grossCredit: 0, netDebit: 0, netCredit: 0, pureDebit: 0, pureCredit: 0 };
          return { total: bData, branches: { [bId]: bData } };
        }
        return data;
      };

      const opStats = getStats(openingMoves, ledger.id);
      const perStats = getStats(periodMoves, ledger.id);

      const calcBal = (dr, cr, type) => type === 'DEBIT' ? (dr - cr) : (cr - dr);

      let staticOp = targetBranchId ? 0 : parseFloat(ledger.openingBalance || 0);

      const opDr = opStats.total.debit;
      const opCr = opStats.total.credit;
      const opBal = staticOp + calcBal(opDr, opCr, ledger.balanceType);

      // Weight Calculations (Group Report)
      const opGross = calcBal(opStats.total.grossDebit, opStats.total.grossCredit, ledger.balanceType);
      const opNet = calcBal(opStats.total.netDebit, opStats.total.netCredit, ledger.balanceType);
      const opPure = calcBal(opStats.total.pureDebit, opStats.total.pureCredit, ledger.balanceType);

      const perDr = perStats.total.debit;
      const perCr = perStats.total.credit;
      const clBal = opBal + calcBal(perDr, perCr, ledger.balanceType);

      const clGross = opGross + calcBal(perStats.total.grossDebit, perStats.total.grossCredit, ledger.balanceType);
      const clNet = opNet + calcBal(perStats.total.netDebit, perStats.total.netCredit, ledger.balanceType);
      const clPure = opPure + calcBal(perStats.total.pureDebit, perStats.total.pureCredit, ledger.balanceType);

      // Branch Breakdowns (Closing Balances)
      const branchClosing = {};

      if (!targetBranchId) {
        const allKeys = new Set([...Object.keys(opStats.branches), ...Object.keys(perStats.branches)]);
        allKeys.forEach(k => {
          const bOpDr = opStats.branches[k]?.debit || 0;
          const bOpCr = opStats.branches[k]?.credit || 0;
          const bPerDr = perStats.branches[k]?.debit || 0;
          const bPerCr = perStats.branches[k]?.credit || 0;

          const bOp = calcBal(bOpDr, bOpCr, ledger.balanceType);
          const bPer = calcBal(bPerDr, bPerCr, ledger.balanceType);
          branchClosing[k] = bOp + bPer;
        });
      } else {
        branchClosing[targetBranchId] = clBal;
      }

      ledgerBalances[ledger.id] = {
        id: ledger.id,
        name: ledger.name,
        ledgerName: ledger.name,
        openingBalance: opBal,
        opening: opBal,
        openingGross: opGross,
        openingNet: opNet,
        openingPure: opPure,
        debit: perDr,
        credit: perCr,
        grossDebit: perStats.total.grossDebit,
        grossCredit: perStats.total.grossCredit,
        netDebit: perStats.total.netDebit,
        netCredit: perStats.total.netCredit,
        pureDebit: perStats.total.pureDebit,
        pureCredit: perStats.total.pureCredit,
        closingBalance: clBal,
        closing: clBal,
        closingGross: clGross,
        closingNet: clNet,
        closingPure: clPure,
        branches: branchClosing,
        type: 'LEDGER',
        groupType: ledger.groupType
      };
    }

    // 5. Build Tree
    const buildTree = (parentId) => {
      const children = groups.filter(g => g.parentId === parentId);

      return children.map(group => {
        const subItems = buildTree(group.id);

        const directLedgers = group.ledgers.map(l => ({
          ...ledgerBalances[l.id],
          groupName: group.name,
          groupType: group.groupType,
          isGroup: false
        }));

        const allChildren = [...subItems, ...directLedgers];

        const totalOp = allChildren.reduce((sum, i) => sum + (i.opening || 0), 0);
        const totalDr = allChildren.reduce((sum, i) => sum + (i.debit || 0), 0);
        const totalCr = allChildren.reduce((sum, i) => sum + (i.credit || 0), 0);
        const totalCl = allChildren.reduce((sum, i) => sum + (i.closing || 0), 0);

        // Branch Aggregates
        const groupBranches = {};
        allBranches.forEach(b => {
          const bId = b.id.toString();
          groupBranches[bId] = allChildren.reduce((sum, i) => {
            const val = (i.branches && i.branches[bId]) ? i.branches[bId] : 0;
            return sum + val;
          }, 0);
        });
        groupBranches['null'] = allChildren.reduce((sum, i) => {
          const val = (i.branches && i.branches['null']) ? i.branches['null'] : 0;
          return sum + val;
        }, 0);

        return {
          id: `group-${group.id}`,
          groupId: group.id,
          name: group.name,
          groupType: group.groupType,
          type: 'GROUP',
          isGroup: true,
          openingBalance: totalOp,
          debit: totalDr,
          credit: totalCr,
          closingBalance: totalCl,
          branches: groupBranches,
          children: allChildren
        };
      }).filter(g =>
        Math.abs(g.closingBalance) > 0.01 || g.debit > 0 || g.credit > 0 || Math.abs(g.openingBalance) > 0.01
      );
    };

    // Construct Root Node
    const fullRootGroup = groups.find(g => g.id === rootGroup.id) || rootGroup;
    const children = buildTree(rootGroup.id);
    const directLedgers = (fullRootGroup.ledgers || []).map(l => ({ ...ledgerBalances[l.id], groupName: rootGroup.name, groupType: rootGroup.groupType, isGroup: false }));
    const allChildren = [...children, ...directLedgers];

    const totalOp = allChildren.reduce((sum, i) => sum + (i.opening || 0), 0);
    const totalDr = allChildren.reduce((sum, i) => sum + (i.debit || 0), 0);
    const totalCr = allChildren.reduce((sum, i) => sum + (i.credit || 0), 0);
    const totalCl = allChildren.reduce((sum, i) => sum + (i.closing || 0), 0);

    const groupBranches = {};
    allBranches.forEach(b => {
      const bId = b.id.toString();
      groupBranches[bId] = allChildren.reduce((sum, i) => sum + ((i.branches && i.branches[bId]) || 0), 0);
    });

    const rootNode = {
      id: `group-${rootGroup.id}`,
      groupId: rootGroup.id,
      name: rootGroup.name,
      groupType: rootGroup.groupType,
      type: 'GROUP',
      isGroup: true,
      openingBalance: totalOp,
      debit: totalDr,
      credit: totalCr,
      closingBalance: totalCl,
      branches: groupBranches,
      children: allChildren
    };

    logDebug('Sending response');
    res.json({
      branches: allBranches,
      report: [rootNode],
      totalOpening: totalOp,
      totalDebit: totalDr,
      totalCredit: totalCr,
      totalClosing: totalCl
    });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ==================== PROFIT & LOSS ====================

// Helper to calculate Stock Value and Weight as of a date
const parseBranchId = (id) => {
  if (!id || id === 'null' || id === 'undefined' || id === '') return null;
  const parsed = parseInt(id);
  return isNaN(parsed) ? null : parsed;
};

const calculateStockData = async (date, branchId) => {
  try {
    if (!date) return { value: 0, weight: 0, branches: {} };

  const parsedBranchId = parseBranchId(branchId);
  const params = parsedBranchId !== null ? [date, parsedBranchId] : [date];

  // 1. Purchases (ADD)
  const purchases = parsedBranchId !== null 
    ? await prisma.$queryRawUnsafe(`
        SELECT 
          p."branchId", 
          SUM(pi.quantity * COALESCE(pr."costPrice", 0)) as value, 
          SUM(pi.quantity * COALESCE(pr."netWeight", 0)) as weight
        FROM "PurchaseItem" pi
        JOIN "Purchase" p ON pi."purchaseId" = p.id
        JOIN "Product" pr ON pi."productId" = pr.id
        WHERE p."purchaseDate" <= $1 AND p."branchId" = $2
        GROUP BY p."branchId"
      `, ...params)
    : await prisma.$queryRawUnsafe(`
        SELECT 
          p."branchId", 
          SUM(pi.quantity * COALESCE(pr."costPrice", 0)) as value, 
          SUM(pi.quantity * COALESCE(pr."netWeight", 0)) as weight
        FROM "PurchaseItem" pi
        JOIN "Purchase" p ON pi."purchaseId" = p.id
        JOIN "Product" pr ON pi."productId" = pr.id
        WHERE p."purchaseDate" <= $1
        GROUP BY p."branchId"
      `, ...params);

  // 2. Sales (Normal) (SUBTRACT)
  const sales = parsedBranchId !== null
    ? await prisma.$queryRawUnsafe(`
        SELECT
          s."branchId",
          SUM(si.quantity * COALESCE(pr."costPrice", 0)) as value,
          SUM(si.quantity * COALESCE(pr."netWeight", 0)) as weight
        FROM "SaleItem" si
        JOIN "Sale" s ON si."saleId" = s.id
        JOIN "Product" pr ON si."productId" = pr.id
        WHERE s."saleDate" <= $1 AND s."isReturn" = false AND s."status" != 'cancelled' AND s."branchId" = $2
        GROUP BY s."branchId"
      `, ...params)
    : await prisma.$queryRawUnsafe(`
        SELECT
          s."branchId",
          SUM(si.quantity * COALESCE(pr."costPrice", 0)) as value,
          SUM(si.quantity * COALESCE(pr."netWeight", 0)) as weight
        FROM "SaleItem" si
        JOIN "Sale" s ON si."saleId" = s.id
        JOIN "Product" pr ON si."productId" = pr.id
        WHERE s."saleDate" <= $1 AND s."isReturn" = false AND s."status" != 'cancelled'
        GROUP BY s."branchId"
      `, ...params);

  // 3. Sales Returns (ADD)
  const saleReturns = parsedBranchId !== null
    ? await prisma.$queryRawUnsafe(`
        SELECT
          s."branchId",
          SUM(si.quantity * COALESCE(pr."costPrice", 0)) as value,
          SUM(si.quantity * COALESCE(pr."netWeight", 0)) as weight
        FROM "SaleItem" si
        JOIN "Sale" s ON si."saleId" = s.id
        JOIN "Product" pr ON si."productId" = pr.id
        WHERE s."saleDate" <= $1 AND s."isReturn" = true AND s."status" != 'cancelled' AND s."branchId" = $2
        GROUP BY s."branchId"
      `, ...params)
    : await prisma.$queryRawUnsafe(`
        SELECT
          s."branchId",
          SUM(si.quantity * COALESCE(pr."costPrice", 0)) as value,
          SUM(si.quantity * COALESCE(pr."netWeight", 0)) as weight
        FROM "SaleItem" si
        JOIN "Sale" s ON si."saleId" = s.id
        JOIN "Product" pr ON si."productId" = pr.id
        WHERE s."saleDate" <= $1 AND s."isReturn" = true AND s."status" != 'cancelled'
        GROUP BY s."branchId"
      `, ...params);

  // 4. Transfers In (ADD)
  const transfersIn = parsedBranchId !== null
    ? await prisma.$queryRawUnsafe(`
        SELECT
          t."toBranchId" as "branchId",
          SUM(ti.quantity * COALESCE(pr."costPrice", 0)) as value,
          SUM(ti.quantity * COALESCE(pr."netWeight", 0)) as weight
        FROM "StockTransferItem" ti
        JOIN "StockTransfer" t ON ti."transferId" = t.id
        JOIN "Product" pr ON ti."productId" = pr.id
        WHERE t."transferDate" <= $1 AND t."status" = 'RECEIVED' AND t."toBranchId" = $2
        GROUP BY t."toBranchId"
      `, ...params)
    : await prisma.$queryRawUnsafe(`
        SELECT
          t."toBranchId" as "branchId",
          SUM(ti.quantity * COALESCE(pr."costPrice", 0)) as value,
          SUM(ti.quantity * COALESCE(pr."netWeight", 0)) as weight
        FROM "StockTransferItem" ti
        JOIN "StockTransfer" t ON ti."transferId" = t.id
        JOIN "Product" pr ON ti."productId" = pr.id
        WHERE t."transferDate" <= $1 AND t."status" = 'RECEIVED'
        GROUP BY t."toBranchId"
      `, ...params);

  // 5. Transfers Out (SUBTRACT)
  const transfersOut = parsedBranchId !== null
    ? await prisma.$queryRawUnsafe(`
        SELECT
          t."fromBranchId" as "branchId",
          SUM(ti.quantity * COALESCE(pr."costPrice", 0)) as value,
          SUM(ti.quantity * COALESCE(pr."netWeight", 0)) as weight
        FROM "StockTransferItem" ti
        JOIN "StockTransfer" t ON ti."transferId" = t.id
        JOIN "Product" pr ON ti."productId" = pr.id
        WHERE t."transferDate" <= $1 AND t."status" != 'CANCELLED' AND t."fromBranchId" = $2
        GROUP BY t."fromBranchId"
      `, ...params)
    : await prisma.$queryRawUnsafe(`
        SELECT
          t."fromBranchId" as "branchId",
          SUM(ti.quantity * COALESCE(pr."costPrice", 0)) as value,
          SUM(ti.quantity * COALESCE(pr."netWeight", 0)) as weight
        FROM "StockTransferItem" ti
        JOIN "StockTransfer" t ON ti."transferId" = t.id
        JOIN "Product" pr ON ti."productId" = pr.id
        WHERE t."transferDate" <= $1 AND t."status" != 'CANCELLED'
        GROUP BY t."fromBranchId"
      `, ...params);

  // 6. Challans (SUBTRACT)
  const challans = parsedBranchId !== null
    ? await prisma.$queryRawUnsafe(`
        SELECT
          c."branchId",
          SUM(ci.quantity * COALESCE(pr."costPrice", 0)) as value,
          SUM(ci.quantity * COALESCE(pr."netWeight", 0)) as weight
        FROM "DeliveryChallanItem" ci
        JOIN "DeliveryChallan" c ON ci."challanId" = c.id
        JOIN "Product" pr ON ci."productId" = pr.id
        WHERE c."challanDate" <= $1 AND c."status" != 'cancelled' AND c."branchId" = $2
        GROUP BY c."branchId"
      `, ...params)
    : await prisma.$queryRawUnsafe(`
        SELECT
          c."branchId",
          SUM(ci.quantity * COALESCE(pr."costPrice", 0)) as value,
          SUM(ci.quantity * COALESCE(pr."netWeight", 0)) as weight
        FROM "DeliveryChallanItem" ci
        JOIN "DeliveryChallan" c ON ci."challanId" = c.id
        JOIN "Product" pr ON ci."productId" = pr.id
        WHERE c."challanDate" <= $1 AND c."status" != 'cancelled'
        GROUP BY c."branchId"
      `, ...params);

  const branches = {};
  let totalValue = 0;
  let totalWeight = 0;

  const processBatch = (batch, type) => {
    batch.forEach(row => {
      const bId = row.branchId || 'null';
      if (!branches[bId]) branches[bId] = { value: 0, weight: 0 };

      const val = parseFloat(row.value || 0);
      const wt = parseFloat(row.weight || 0);

      if (type === 'ADD') {
        branches[bId].value += val;
        branches[bId].weight += wt;
        totalValue += val;
        totalWeight += wt;
      } else {
        branches[bId].value -= val;
        branches[bId].weight -= wt;
        totalValue -= val;
        totalWeight -= wt;
      }
    });
  };

  processBatch(purchases, 'ADD');
  processBatch(saleReturns, 'ADD');
  processBatch(transfersIn, 'ADD');
  processBatch(sales, 'SUBTRACT');
  processBatch(transfersOut, 'SUBTRACT');
  processBatch(challans, 'SUBTRACT');

  return { value: totalValue, weight: totalWeight, branches };

  } catch (err) {
    console.error('[calculateStockData] Error:', err);
    return { value: 0, weight: 0, branches: {} };
  }
};

exports.getProfitLoss = async (req, res) => {
  try {
    let { startDate, endDate, branchId } = req.query;

    if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
      branchId = req.user.branchId?.toString();
    }
    const branch = parseBranchId(branchId);

    // Start of day
    const startStr = startDate || (new Date().getFullYear()) + '-04-01'; // April 1st default
    const start = new Date(startStr);
    if (isNaN(start.getTime())) start.setTime(new Date(new Date().getFullYear(), 3, 1).getTime());
    start.setHours(0, 0, 0, 0);

    const endStr = endDate || new Date().toISOString().split('T')[0];
    const end = new Date(endStr);
    if (isNaN(end.getTime())) end.setTime(new Date().getTime());
    end.setHours(23, 59, 59, 999);

    // 0. Fetch Active Branches (for columns)
    const allBranches = await prisma.branch.findMany({
      where: { isActive: true },
      select: { id: true, name: true }
    });

    // 1. Fetch Groups (INCOME, EXPENSES)
    const groups = await prisma.accountGroup.findMany({
      where: {
        OR: [
          { groupType: { in: ['INCOME', 'EXPENSES', 'DIRECT_INCOME', 'INDIRECT_INCOME', 'DIRECT_EXPENSES', 'INDIRECT_EXPENSES'] } },
          { groupType: { contains: 'income', mode: 'insensitive' } },
          { groupType: { contains: 'expense', mode: 'insensitive' } }
        ]
      },
      include: {
        ledgers: true
      },
      orderBy: { name: 'asc' }
    });

    // 2. Calculate Ledger Balances
    const ledgerBalances = {};
    const allLedgers = groups.flatMap(g => g.ledgers);

    for (const ledger of allLedgers) {
      // Net change (Debit - Credit)
      const change = await calculateNetChange(ledger.id, start, end, branch);
      // change = { total: val, branches: { '1': val, ... } }

      let amount = 0;
      let branchAmounts = {};

      if (ledger.balanceType === 'DEBIT') { // Expense
        amount = change.total;
        if (change.branches) {
          Object.entries(change.branches).forEach(([bId, val]) => branchAmounts[bId] = val);
        }
      } else { // Income
        amount = -change.total; // (Credit - Debit) = -(Debit - Credit)
        if (change.branches) {
          Object.entries(change.branches).forEach(([bId, val]) => branchAmounts[bId] = -val);
        }
      }

      ledgerBalances[ledger.id] = {
        id: ledger.id,
        name: ledger.name,
        groupName: '',
        groupType: '',
        amount: amount,
        branches: branchAmounts,
        type: 'LEDGER',
        level: 0
      };
    }

    // 3. Recursive Tree Builder
    const buildTree = (parentId, rootType) => {
      const childrenGroups = groups.filter(g => g.parentId === parentId);

      const isIncomeLike = (type) => ['INCOME', 'DIRECT_INCOME', 'INDIRECT_INCOME'].includes(type) || type.toLowerCase().includes('income');
      const isExpenseLike = (type) => ['EXPENSES', 'DIRECT_EXPENSES', 'INDIRECT_EXPENSES'].includes(type) || type.toLowerCase().includes('expense');

      const relevantGroups = parentId === null
        ? childrenGroups.filter(g => rootType === 'INCOME' ? isIncomeLike(g.groupType) : isExpenseLike(g.groupType))
        : childrenGroups;

      return relevantGroups.map(group => {
        const subItems = buildTree(group.id, rootType);

        const directLedgers = group.ledgers.map(l => ({
          ...ledgerBalances[l.id],
          groupName: group.name,
          groupType: group.groupType,
          isGroup: false,
          amount: ledgerBalances[l.id].amount,
          branches: ledgerBalances[l.id].branches
        })).filter(l => Math.abs(l.amount) > 0.01);

        const allChildren = [...subItems, ...directLedgers];

        const totalAmount = allChildren.reduce((sum, item) => sum + (item.total || item.amount || 0), 0);

        // Aggregate Branches
        const groupBranches = {};
        allBranches.forEach(b => {
          const bId = b.id.toString();
          groupBranches[bId] = allChildren.reduce((sum, item) => {
            const val = (item.branches && item.branches[bId]) ? parseFloat(item.branches[bId]) : 0;
            return sum + val;
          }, 0);
        });
        groupBranches['null'] = allChildren.reduce((sum, item) => {
          const val = (item.branches && item.branches['null']) ? parseFloat(item.branches['null']) : 0;
          return sum + val;
        }, 0);

        return {
          id: `group-${group.id}`,
          groupId: group.id,
          name: group.name,
          groupType: group.groupType,
          type: 'GROUP',
          isGroup: true,
          amount: totalAmount,
          total: totalAmount,
          branches: groupBranches,
          children: allChildren
        };
      }).filter(g => Math.abs(g.total) > 0.01);
    };

    const incomeTree = buildTree(null, 'INCOME');
    const expenseTree = buildTree(null, 'EXPENSES');

    // --- STOCK CALCULATIONS ---
    const openDate = new Date(start);
    openDate.setMilliseconds(openDate.getMilliseconds() - 1);
    const openingStock = await calculateStockData(openDate, branch);
    const closingStock = await calculateStockData(end, branch);

    // Add Opening Stock to Expenses Tree
    if (openingStock.value > 0) {
      expenseTree.unshift({
        id: 'stock-open-group',
        name: 'Opening Stock',
        type: 'GROUP',
        isGroup: true,
        groupType: 'EXPENSES',
        total: openingStock.value,
        amount: openingStock.value,
        branches: openingStock.branches,
        children: [{
          id: 'stock-open-ledger',
          name: 'Opening Stock Value',
          type: 'LEDGER',
          amount: openingStock.value,
          weight: openingStock.weight,
          branches: openingStock.branches,
          isGroup: false
        }]
      });
    }

    // Add Closing Stock to Income Tree
    if (closingStock.value > 0) {
      incomeTree.push({
        id: 'stock-close-group',
        name: 'Closing Stock',
        type: 'GROUP',
        isGroup: true,
        groupType: 'INCOME',
        total: closingStock.value,
        amount: closingStock.value,
        branches: closingStock.branches,
        children: [{
          id: 'stock-close-ledger',
          name: 'Closing Stock Value',
          type: 'LEDGER',
          amount: closingStock.value,
          weight: closingStock.weight,
          branches: closingStock.branches,
          isGroup: false
        }]
      });
    }

    const totalIncome = incomeTree.reduce((sum, item) => sum + item.total, 0);
    const totalExpenses = expenseTree.reduce((sum, item) => sum + item.total, 0);
    const netProfit = totalIncome - totalExpenses;

    // Branch Totals
    const branchesTotalIncome = {};
    const branchesTotalExpenses = {};
    const branchesNetProfit = {};

    const sumBranches = (tree, targetMap) => {
      tree.forEach(node => {
        if (node.branches) {
          Object.entries(node.branches).forEach(([bId, val]) => {
            if (!targetMap[bId]) targetMap[bId] = 0;
            targetMap[bId] += val;
          });
        }
      });
    };
    sumBranches(incomeTree, branchesTotalIncome);
    sumBranches(expenseTree, branchesTotalExpenses);

    // Categorize for Gross Profit
    const isDirect = (type) => ['DIRECT_INCOME', 'DIRECT_EXPENSES', 'TRADING'].includes(type) || type.toLowerCase().includes('direct');
    
    const directIncome = incomeTree.filter(g => isDirect(g.groupType)).reduce((s, g) => s + g.total, 0);
    const indirectIncome = incomeTree.filter(g => !isDirect(g.groupType)).reduce((s, g) => s + g.total, 0);
    
    const directExpense = expenseTree.filter(g => isDirect(g.groupType)).reduce((s, g) => s + g.total, 0);
    const indirectExpense = expenseTree.filter(g => !isDirect(g.groupType)).reduce((s, g) => s + g.total, 0);

    const grossProfit = directIncome - directExpense;

    // Net Profit per branch
    allBranches.forEach(b => {
      const bId = b.id.toString();
      const inc = branchesTotalIncome[bId] || 0;
      const exp = branchesTotalExpenses[bId] || 0;
      branchesNetProfit[bId] = inc - exp;
    });
    // Handle null branch (entries without branch ID)
    const nullInc = branchesTotalIncome['null'] || 0;
    const nullExp = branchesTotalExpenses['null'] || 0;
    branchesNetProfit['null'] = nullInc - nullExp;


    res.json({
      branches: allBranches,
      income: incomeTree,
      expenses: expenseTree,
      totalIncome,
      totalExpenses,
      directIncome,
      indirectIncome,
      directExpense,
      indirectExpense,
      grossProfit,
      netProfit,
      branchesTotalIncome,
      branchesTotalExpenses,
      branchesNetProfit,
      isProfitable: netProfit >= 0,
      openingStock,
      closingStock
    });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ==================== BALANCE SHEET ====================

exports.getBalanceSheet = async (req, res) => {
  try {
    let { asOfDate, branchId } = req.query;

    if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
      branchId = req.user.branchId?.toString();
    }
    const dateStr = asOfDate || new Date().toISOString().split('T')[0];
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) date.setTime(new Date().getTime());
    date.setHours(23, 59, 59, 999);

    const branch = parseBranchId(branchId);

    // 0. Fetch Active Branches for Columns
    const allBranches = await prisma.branch.findMany({
      where: { isActive: true },
      select: { id: true, name: true }
    });

    // 1. Fetch Groups (ASSETS, LIABILITIES, EQUITY)
    const groups = await prisma.accountGroup.findMany({
      where: {
        groupType: { in: ['ASSETS', 'LIABILITIES', 'EQUITY'] }
      },
      include: {
        ledgers: true
      },
      orderBy: { name: 'asc' }
    });

    // 1.1 Fetch All Ledgers with Branch Balances for Opening Calculation
    const allLedgerIds = groups.flatMap(g => g.ledgers.map(l => l.id));
    const allLedgersWithBranches = await prisma.ledger.findMany({
      where: { id: { in: allLedgerIds } },
      include: { branchBalances: true }
    });
    const ledgerBranchMap = allLedgersWithBranches.reduce((acc, l) => {
      acc[l.id] = l;
      return acc;
    }, {});

    // 1.2 Fetch Bulk Movements
    const periodMoves = await fetchLedgerMovements(null, date);

    // 2. Calculate Ledger Balances
    const ledgerBalances = {};

    for (const lId of allLedgerIds) {
      const ledger = ledgerBranchMap[lId];
      if (!ledger) continue;

      let totalDr = 0;
      let totalCr = 0;
      let branchClosing = {};

      const data = periodMoves[ledger.id];
      if (data) {
        if (branch) {
           const bId = branch.toString();
           const bData = data.branches[bId] || { debit: 0, credit: 0 };
           totalDr = bData.debit;
           totalCr = bData.credit;
        } else {
           totalDr = data.total.debit;
           totalCr = data.total.credit;
        }
      }

      const calcBal = (dr, cr, type) => type === 'DEBIT' ? (dr - cr) : (cr - dr);
      let movement = calcBal(totalDr, totalCr, ledger.balanceType);

      // Determine static opening balance for this ledger/branch
      let staticOp = 0;
      if (branch) {
        const branchOp = ledger.branchBalances.find(b => b.branchId === branch);
        if (branchOp) {
          staticOp = (branchOp.balanceType === ledger.balanceType) ? parseFloat(branchOp.openingBalance) : -parseFloat(branchOp.openingBalance);
        }
        branchClosing[branch] = staticOp + movement;
      } else {
        // Global view: Sum of all branch-specific openings + Global legacy opening
        const branchOpeningsSum = ledger.branchBalances.reduce((sum, bb) => {
          const amt = (bb.balanceType === ledger.balanceType) ? parseFloat(bb.openingBalance) : -parseFloat(bb.openingBalance);
          return sum + amt;
        }, 0);
        staticOp = parseFloat(ledger.openingBalance || 0) + branchOpeningsSum;
        
        // Build branch breakdown
        const allKeys = new Set([...Object.keys(data?.branches || {}), ...ledger.branchBalances.map(b => b.branchId.toString())]);
        allKeys.forEach(k => {
          const bId = parseInt(k);
          const bPerDr = data?.branches[k]?.debit || 0;
          const bPerCr = data?.branches[k]?.credit || 0;

          // Branch static opening
          const bBranchOp = ledger.branchBalances.find(b => b.branchId === bId);
          let bStaticOp = 0;
          if (bBranchOp) {
            bStaticOp = (bBranchOp.balanceType === ledger.balanceType) ? parseFloat(bBranchOp.openingBalance) : -parseFloat(bBranchOp.openingBalance);
          }
          const bPer = calcBal(bPerDr, bPerCr, ledger.balanceType);
          branchClosing[k] = bStaticOp + bPer;
        });

        if (parseFloat(ledger.openingBalance) !== 0) {
          branchClosing['null'] = (branchClosing['null'] || 0) + parseFloat(ledger.openingBalance);
        }
      }

      const clBal = staticOp + movement;

      ledgerBalances[ledger.id] = {
        id: ledger.id,
        name: ledger.name,
        groupName: '', 
        groupType: '',
        amount: clBal,
        branches: branchClosing,
        type: 'LEDGER',
        level: 0
      };
    }

    // 3. Recursive Tree Builder
    const buildTree = (parentId, rootType) => {
      const childrenGroups = groups.filter(g => g.parentId === parentId);

      const relevantGroups = parentId === null
        ? childrenGroups.filter(g => g.groupType === rootType)
        : childrenGroups;

      return relevantGroups.map(group => {
        const subItems = buildTree(group.id, rootType);

        const directLedgers = group.ledgers.map(l => ({
          ...ledgerBalances[l.id],
          groupName: group.name,
          groupType: group.groupType,
          isGroup: false,
          amount: ledgerBalances[l.id].amount,
          branches: ledgerBalances[l.id].branches
        })).filter(l => Math.abs(l.amount) > 0.01); // Filter only if total > 0? Or if any branch > 0?
        // Better to filter if total is significant, but seeing branch-only movement might be useful.
        // For now, adhere to total.

        const allChildren = [...subItems, ...directLedgers];

        const totalAmount = allChildren.reduce((sum, item) => sum + (item.total || item.amount || 0), 0);

        // Aggregate Branches for Group
        const groupBranches = {};
        allBranches.forEach(b => {
          const bId = b.id.toString();
          groupBranches[bId] = allChildren.reduce((sum, item) => {
            const itemVal = (item.branches && item.branches[bId]) ? parseFloat(item.branches[bId]) : 0;
            return sum + itemVal;
          }, 0);
        });
        // Also handle 'null' branch bucket if exists
        groupBranches['null'] = allChildren.reduce((sum, item) => {
          const itemVal = (item.branches && item.branches['null']) ? parseFloat(item.branches['null']) : 0;
          return sum + itemVal;
        }, 0);


        return {
          id: `group-${group.id}`,
          groupId: group.id,
          name: group.name,
          groupType: group.groupType,
          type: 'GROUP',
          isGroup: true,
          amount: totalAmount,
          total: totalAmount,
          branches: groupBranches,
          children: allChildren
        };
      }).filter(g => Math.abs(g.total) > 0.01);
    };

    const assetsTree = buildTree(null, 'ASSETS');
    const liabilitiesTree = buildTree(null, 'LIABILITIES');
    const equityTree = buildTree(null, 'EQUITY');

    // 4. Calculate P&L (Retained Earnings) and Closing Stock
    // Calculate Net Profit (Income - Expense) up to this date
    const plResult = await getProfitLossData(date, branch); // Returns { netProfit, branches, closingStock }

    // Inject Closing Stock into Assets
    if (plResult.closingStock && plResult.closingStock.value > 0) {
      assetsTree.push({
        id: 'closing-stock-asset-group',
        name: 'Closing Stock (Valuation)',
        type: 'GROUP',
        isGroup: true,
        groupType: 'ASSETS',
        total: plResult.closingStock.value,
        amount: plResult.closingStock.value,
        branches: plResult.closingStock.branches || {},
        children: [{
          id: 'closing-stock-asset-ledger',
          name: 'Closing Stock Value',
          type: 'LEDGER',
          amount: plResult.closingStock.value,
          branches: plResult.closingStock.branches || {},
          isGroup: false
        }]
      });
    }

    if (Math.abs(plResult.netProfit) > 0.01) {
      // Create a virtual "Retained Earnings" group or ledger
      equityTree.push({
        id: 'retained-earnings-group',
        name: 'Retained Earnings / Net Profit',
        type: 'GROUP',
        isGroup: true,
        groupType: 'EQUITY',
        amount: plResult.netProfit,
        total: plResult.netProfit,
        branches: plResult.branchData || {},
        children: [{
          id: 'net-profit-ledger',
          name: plResult.netProfit >= 0 ? 'Net Profit (Accumulated)' : 'Net Loss (Accumulated)',
          type: 'LEDGER',
          amount: plResult.netProfit,
          branches: plResult.branchData || {},
          isGroup: false
        }]
      });
    }

    const totalAssets = assetsTree.reduce((sum, item) => sum + parseFloat(item.total || 0), 0);
    const totalLiabilities = liabilitiesTree.reduce((sum, item) => sum + parseFloat(item.total || 0), 0);
    const totalEquity = equityTree.reduce((sum, item) => sum + parseFloat(item.total || 0), 0);

    // Calculate Totals for Branches
    const branchesTotalAssets = {};
    const branchesTotalLiabilities = {};
    const branchesTotalEquity = {};

    const sumBranches = (tree, targetMap) => {
      tree.forEach(node => { // Top level groups
        if (node.branches) {
          Object.entries(node.branches).forEach(([bId, val]) => {
            if (!targetMap[bId]) targetMap[bId] = 0;
            targetMap[bId] += val;
          });
        }
      });
    };
    sumBranches(assetsTree, branchesTotalAssets);
    sumBranches(liabilitiesTree, branchesTotalLiabilities);
    sumBranches(equityTree, branchesTotalEquity);


    const balanced = Math.abs(totalAssets - (totalLiabilities + totalEquity)) < 2.0;

    res.json({
      branches: allBranches, // Send branch list for columns
      assets: assetsTree,
      liabilities: liabilitiesTree,
      equity: equityTree,
      totalAssets,
      totalLiabilities,
      totalEquity,
      // Branch Totals
      branchesTotalAssets,
      branchesTotalLiabilities,
      branchesTotalEquity,
      balanced
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Helper for single ledger statement calculation
const calculateSingleLedgerStatement = async (ledgerId, startDate, endDate, branchId) => {
  const ledger = await prisma.ledger.findUnique({
    where: { id: parseInt(ledgerId) },
    include: { group: true, branchBalances: true }
  });

  if (!ledger) return null;

  let staticOp = 0;
  if (branchId) {
    const bId = parseInt(branchId);
    const branchOp = ledger.branchBalances.find(b => b.branchId === bId);
    if (branchOp) {
      staticOp = (branchOp.balanceType === ledger.balanceType) ? parseFloat(branchOp.openingBalance) : -parseFloat(branchOp.openingBalance);
    }
  } else {
    const branchOpeningsSum = ledger.branchBalances.reduce((sum, bb) => {
      const amt = (bb.balanceType === ledger.balanceType) ? parseFloat(bb.openingBalance) : -parseFloat(bb.openingBalance);
      return sum + amt;
    }, 0);
    staticOp = parseFloat(ledger.openingBalance || 0) + branchOpeningsSum;
  }

  let calculatedOpeningBalance = staticOp;
  
  // Static Weight Opening
  let staticPureOp = 0;
  let staticGrossOp = 0;
  let staticNetOp = 0;
  let staticStoneOp = 0;

  if (branchId) {
    const bId = parseInt(branchId);
    const branchOp = ledger.branchBalances.find(b => b.branchId === bId);
    if (branchOp) {
      staticPureOp = (branchOp.balanceType === ledger.balanceType) ? parseFloat(branchOp.openingPureWeight || 0) : -parseFloat(branchOp.openingPureWeight || 0);
      staticGrossOp = (branchOp.balanceType === ledger.balanceType) ? parseFloat(branchOp.openingGrossWeight || 0) : -parseFloat(branchOp.openingGrossWeight || 0);
      staticNetOp = (branchOp.balanceType === ledger.balanceType) ? parseFloat(branchOp.openingNetWeight || 0) : -parseFloat(branchOp.openingNetWeight || 0);
      staticStoneOp = (branchOp.balanceType === ledger.balanceType) ? parseFloat(branchOp.openingStoneWeight || 0) : -parseFloat(branchOp.openingStoneWeight || 0);
    }
  } else {
    const branchPureSum = ledger.branchBalances.reduce((sum, bb) => {
      const amt = (bb.balanceType === ledger.balanceType) ? parseFloat(bb.openingPureWeight || 0) : -parseFloat(bb.openingPureWeight || 0);
      return sum + amt;
    }, 0);
    const branchGrossSum = ledger.branchBalances.reduce((sum, bb) => {
      const amt = (bb.balanceType === ledger.balanceType) ? parseFloat(bb.openingGrossWeight || 0) : -parseFloat(bb.openingGrossWeight || 0);
      return sum + amt;
    }, 0);
    const branchNetSum = ledger.branchBalances.reduce((sum, bb) => {
      const amt = (bb.balanceType === ledger.balanceType) ? parseFloat(bb.openingNetWeight || 0) : -parseFloat(bb.openingNetWeight || 0);
      return sum + amt;
    }, 0);
    const branchStoneSum = ledger.branchBalances.reduce((sum, bb) => {
      const amt = (bb.balanceType === ledger.balanceType) ? parseFloat(bb.openingStoneWeight || 0) : -parseFloat(bb.openingStoneWeight || 0);
      return sum + amt;
    }, 0);

    staticPureOp = parseFloat(ledger.openingPureWeight || 0) + branchPureSum;
    staticGrossOp = parseFloat(ledger.openingGrossWeight || 0) + branchGrossSum;
    staticNetOp = parseFloat(ledger.openingNetWeight || 0) + branchNetSum;
    staticStoneOp = parseFloat(ledger.openingStoneWeight || 0) + branchStoneSum;
  }

  let openingPureWeight = staticPureOp;
  let openingGrossWeight = staticGrossOp;
  let openingNetWeight = staticNetOp;
  let openingStoneWeight = staticStoneOp;

  if (startDate) {
    const start = new Date(startDate);
    const preDebit = await prisma.journalEntry.aggregate({
      _sum: { amount: true, grossWeight: true, netWeight: true, stoneWeight: true, pureWeight: true },
      where: {
        debitLedgerId: parseInt(ledgerId),
        voucher: { status: 'POSTED', date: { lt: start }, ...(branchId ? { branchId: parseInt(branchId) } : {}) }
      }
    });

    const preCredit = await prisma.journalEntry.aggregate({
      _sum: { amount: true, grossWeight: true, netWeight: true, stoneWeight: true, pureWeight: true },
      where: {
        creditLedgerId: parseInt(ledgerId),
        voucher: { status: 'POSTED', date: { lt: start }, ...(branchId ? { branchId: parseInt(branchId) } : {}) }
      }
    });

    const totalPreDebit = preDebit._sum.amount || 0;
    const totalPreCredit = preCredit._sum.amount || 0;
    const totalPreDebitPure = parseFloat(preDebit._sum.pureWeight || 0);
    const totalPreCreditPure = parseFloat(preCredit._sum.pureWeight || 0);
    const totalPreDebitGross = parseFloat(preDebit._sum.grossWeight || 0);
    const totalPreCreditGross = parseFloat(preCredit._sum.grossWeight || 0);
    const totalPreDebitNet = parseFloat(preDebit._sum.netWeight || 0);
    const totalPreCreditNet = parseFloat(preCredit._sum.netWeight || 0);
    const totalPreDebitStone = parseFloat(preDebit._sum.stoneWeight || 0);
    const totalPreCreditStone = parseFloat(preCredit._sum.stoneWeight || 0);

    if (ledger.balanceType === 'DEBIT') {
      calculatedOpeningBalance = calculatedOpeningBalance + parseFloat(totalPreDebit) - parseFloat(totalPreCredit);
      openingPureWeight = openingPureWeight + totalPreDebitPure - totalPreCreditPure;
      openingGrossWeight = openingGrossWeight + totalPreDebitGross - totalPreCreditGross;
      openingNetWeight = openingNetWeight + totalPreDebitNet - totalPreCreditNet;
      openingStoneWeight = openingStoneWeight + totalPreDebitStone - totalPreCreditStone;
    } else {
      calculatedOpeningBalance = calculatedOpeningBalance + parseFloat(totalPreCredit) - parseFloat(totalPreDebit);
      openingPureWeight = openingPureWeight + totalPreCreditPure - totalPreDebitPure;
      openingGrossWeight = openingGrossWeight + totalPreCreditGross - totalPreDebitGross;
      openingNetWeight = openingNetWeight + totalPreCreditNet - totalPreDebitNet;
      openingStoneWeight = openingStoneWeight + totalPreCreditStone - totalPreDebitStone;
    }
  }

  const dateFilter = {};
  if (startDate && endDate) {
    dateFilter.date = { gte: new Date(startDate), lte: new Date(endDate) };
  }

  const debitEntries = await prisma.journalEntry.findMany({
    where: {
      debitLedgerId: parseInt(ledgerId),
      voucher: { status: 'POSTED', ...dateFilter, ...(branchId ? { branchId: parseInt(branchId) } : {}) }
    },
    include: { voucher: true, creditLedger: true }
  });

  const creditEntries = await prisma.journalEntry.findMany({
    where: {
      creditLedgerId: parseInt(ledgerId),
      voucher: { status: 'POSTED', ...dateFilter, ...(branchId ? { branchId: parseInt(branchId) } : {}) }
    },
    include: { voucher: true, debitLedger: true }
  });

  // Identify vouchers that might need detailed breakdown (Multiple Accounts)
  const voucherIdsWithMulti = new Set();
  debitEntries.forEach(e => { if (!e.creditLedger) voucherIdsWithMulti.add(e.voucherId); });
  creditEntries.forEach(e => { if (!e.debitLedger) voucherIdsWithMulti.add(e.voucherId); });

  const multiVoucherDetails = {};
  if (voucherIdsWithMulti.size > 0) {
    const allVoucherEntries = await prisma.journalEntry.findMany({
      where: { voucherId: { in: Array.from(voucherIdsWithMulti) } },
      include: { debitLedger: true, creditLedger: true }
    });

    allVoucherEntries.forEach(ve => {
      if (!multiVoucherDetails[ve.voucherId]) multiVoucherDetails[ve.voucherId] = [];
      multiVoucherDetails[ve.voucherId].push(ve);
    });
  }

  const allEntries = [
    ...debitEntries.map(e => {
      const isMulti = !e.creditLedger;
      let details = null;
      if (isMulti && multiVoucherDetails[e.voucherId]) {
        // For a debit entry, show all opposing credit entries
        details = multiVoucherDetails[e.voucherId]
          .filter(ve => ve.creditLedgerId)
          .map(ve => ({
            ledgerName: ve.creditLedger?.name || 'Unknown',
            amount: parseFloat(ve.amount),
            type: 'CREDIT'
          }));
      }

      return {
        id: e.id,
        date: e.voucher.date,
        voucherNumber: e.voucher.voucherNumber,
        voucherType: e.voucher.voucherType,
        particulars: e.creditLedger?.name || 'Multiple Accounts',
        details,
        debit: parseFloat(e.amount),
        credit: 0,
        grossWeight: parseFloat(e.grossWeight || 0),
        stoneWeight: parseFloat(e.stoneWeight || 0),
        netWeight: parseFloat(e.netWeight || 0),
        pureWeight: parseFloat(e.pureWeight || 0),
        touch: parseFloat(e.touch || 0),
        weightSide: 'DEBIT',
        narration: e.voucher.narration
      };
    }),
    ...creditEntries.map(e => {
      const isMulti = !e.debitLedger;
      let details = null;
      if (isMulti && multiVoucherDetails[e.voucherId]) {
        // For a credit entry, show all opposing debit entries
        details = multiVoucherDetails[e.voucherId]
          .filter(ve => ve.debitLedgerId)
          .map(ve => ({
            ledgerName: ve.debitLedger?.name || 'Unknown',
            amount: parseFloat(ve.amount),
            type: 'DEBIT'
          }));
      }

      return {
        id: e.id,
        date: e.voucher.date,
        voucherNumber: e.voucher.voucherNumber,
        voucherType: e.voucher.voucherType,
        particulars: e.debitLedger?.name || 'Multiple Accounts',
        details,
        debit: 0,
        credit: parseFloat(e.amount),
        grossWeight: parseFloat(e.grossWeight || 0),
        stoneWeight: parseFloat(e.stoneWeight || 0),
        netWeight: parseFloat(e.netWeight || 0),
        pureWeight: parseFloat(e.pureWeight || 0),
        touch: parseFloat(e.touch || 0),
        weightSide: 'CREDIT',
        narration: e.voucher.narration
      };
    })
  ].sort((a, b) => {
    const dateDiff = new Date(a.date) - new Date(b.date);
    if (dateDiff !== 0) return dateDiff;
    return a.id - b.id;
  });

  let runningBalance = calculatedOpeningBalance;
  let runningPureWeight = openingPureWeight;
  let runningGrossWeight = openingGrossWeight;
  let runningNetWeight = openingNetWeight;
  let runningStoneWeight = openingStoneWeight;

  const statement = allEntries.map(entry => {
    if (ledger.balanceType === 'DEBIT') {
      runningBalance = runningBalance + entry.debit - entry.credit;
      runningPureWeight = runningPureWeight + (entry.weightSide === 'DEBIT' ? entry.pureWeight : -entry.pureWeight);
      runningGrossWeight = runningGrossWeight + (entry.weightSide === 'DEBIT' ? entry.grossWeight : -entry.grossWeight);
      runningNetWeight = runningNetWeight + (entry.weightSide === 'DEBIT' ? entry.netWeight : -entry.netWeight);
      runningStoneWeight = runningStoneWeight + (entry.weightSide === 'DEBIT' ? entry.stoneWeight : -entry.stoneWeight);
    } else {
      runningBalance = runningBalance + entry.credit - entry.debit;
      runningPureWeight = runningPureWeight + (entry.weightSide === 'CREDIT' ? entry.pureWeight : -entry.pureWeight);
      runningGrossWeight = runningGrossWeight + (entry.weightSide === 'CREDIT' ? entry.grossWeight : -entry.grossWeight);
      runningNetWeight = runningNetWeight + (entry.weightSide === 'CREDIT' ? entry.netWeight : -entry.netWeight);
      runningStoneWeight = runningStoneWeight + (entry.weightSide === 'CREDIT' ? entry.stoneWeight : -entry.stoneWeight);
    }

    return {
      ...entry, balance: runningBalance, pureWeightBalance: runningPureWeight,
      grossWeightBalance: runningGrossWeight, netWeightBalance: runningNetWeight, stoneWeightBalance: runningStoneWeight
    };
  });

  return {
    ledger: {
      id: ledger.id, name: ledger.name, groupName: ledger.group.name,
      openingBalance: calculatedOpeningBalance, openingPureWeight, openingGrossWeight,
      openingNetWeight, openingStoneWeight, balanceType: ledger.balanceType
    },
    statement,
    closingBalance: runningBalance,
    closingPureWeight: runningPureWeight,
    closingGrossWeight: runningGrossWeight,
    closingNetWeight: runningNetWeight,
    closingStoneWeight: runningStoneWeight
  };
};

// ==================== LEDGER STATEMENT ====================

exports.getLedgerStatement = async (req, res) => {
  try {
    let { ledgerId, startDate, endDate, branchId } = req.query;

    if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
      branchId = req.user.branchId?.toString();
    }

    if (!ledgerId) {
      return res.status(400).json({ error: 'Ledger ID is required' });
    }

    if (ledgerId === 'ALL') {
      // Fetch all ledgers
      const ledgers = await prisma.ledger.findMany({
        where: { isActive: true },
        select: { id: true }
      });

      const reports = [];
      let grandTotalDebit = 0;
      let grandTotalCredit = 0;

      for (const l of ledgers) {
        const report = await calculateSingleLedgerStatement(l.id, startDate, endDate, branchId);
        if (report) {
          // Only include if has activity or non-zero balance
          const hasActivity = report.statement.length > 0;
          const hasBalance = Math.abs(report.ledger.openingBalance) > 0.01 || Math.abs(report.closingBalance) > 0.01;
          const hasWeight = Math.abs(report.ledger.openingPureWeight) > 0.001 || Math.abs(report.closingPureWeight) > 0.001;

          if (hasActivity || hasBalance || hasWeight) {
            reports.push(report);
            
            // Calculate totals for this ledger to add to grand total
            report.statement.forEach(item => {
              grandTotalDebit += item.debit;
              grandTotalCredit += item.credit;
            });
          }
        }
      }

      return res.json({
        isAllLedgers: true,
        reports,
        grandTotalDebit,
        grandTotalCredit
      });
    }

    const report = await calculateSingleLedgerStatement(ledgerId, startDate, endDate, branchId);
    if (!report) {
      return res.status(404).json({ error: 'Ledger not found' });
    }

    res.json(report);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ==================== DAY BOOK ====================

exports.getDayBook = async (req, res) => {
  try {
    let { startDate, endDate, branchId, transactionType, searchTerm } = req.query;

    if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
      branchId = req.user.branchId?.toString();
    }

    const start = startDate ? new Date(startDate) : new Date();
    start.setHours(0, 0, 0, 0);
    const end = endDate ? new Date(endDate) : new Date();
    end.setHours(23, 59, 59, 999);

    const bId = branchId ? parseInt(branchId) : null;

    // 1. Calculate Opening Balance (Financial & Weights)
    const preDebit = await prisma.journalEntry.aggregate({
      _sum: { amount: true, pureWeight: true },
      where: {
        debitLedgerId: { not: null },
        voucher: { status: 'POSTED', date: { lt: start }, ...(bId ? { branchId: bId } : {}) }
      }
    });

    const preCredit = await prisma.journalEntry.aggregate({
      _sum: { amount: true, pureWeight: true },
      where: {
        creditLedgerId: { not: null },
        voucher: { status: 'POSTED', date: { lt: start }, ...(bId ? { branchId: bId } : {}) }
      }
    });

    const openingBalance = (preDebit._sum.amount || 0) - (preCredit._sum.amount || 0);
    const openingWeight = parseFloat(preDebit._sum.pureWeight || 0) - parseFloat(preCredit._sum.pureWeight || 0);

    // 2. Fetch Vouchers in Range
    const where = {
      date: { gte: start, lte: end },
      status: 'POSTED',
      ...(bId ? { branchId: bId } : {})
    };

    if (transactionType && transactionType !== 'ALL') {
      where.voucherType = transactionType;
    }

    if (searchTerm) {
      where.OR = [
        { voucherNumber: { contains: searchTerm, mode: 'insensitive' } },
        { narration: { contains: searchTerm, mode: 'insensitive' } },
        { entries: { some: { debitLedger: { name: { contains: searchTerm, mode: 'insensitive' } } } } },
        { entries: { some: { creditLedger: { name: { contains: searchTerm, mode: 'insensitive' } } } } }
      ];
    }

    const vouchers = await prisma.voucher.findMany({
      where,
      include: {
        entries: {
          include: {
            debitLedger: true,
            creditLedger: true
          }
        },
        branch: { select: { name: true } }
      },
      orderBy: [
        { date: 'asc' },
        { voucherNumber: 'asc' }
      ]
    });

    // 3. Process Vouchers for Tally-style view
    let runningBalance = openingBalance;
    let runningWeight = openingWeight;

    const dayBook = vouchers.map(v => {
      let debit = 0;
      let credit = 0;
      let weightIn = 0;
      let weightOut = 0;

      v.entries.forEach(e => {
        if (e.debitLedgerId) {
          debit += parseFloat(e.amount || 0);
          weightIn += parseFloat(e.pureWeight || 0);
        }
        if (e.creditLedgerId) {
          credit += parseFloat(e.amount || 0);
          weightOut += parseFloat(e.pureWeight || 0);
        }
      });

      // Particulars selection
      let particulars = 'Multiple Accounts';
      let otherLedger = '';
      
      if (v.entries.length === 2) {
        const dr = v.entries.find(e => e.debitLedgerId);
        const cr = v.entries.find(e => e.creditLedgerId);
        if (['RECEIPT', 'CONTRA'].includes(v.voucherType)) {
          particulars = cr?.creditLedger?.name || 'Unknown';
          otherLedger = dr?.debitLedger?.name || 'Unknown';
        } else {
          particulars = dr?.debitLedger?.name || 'Unknown';
          otherLedger = cr?.creditLedger?.name || 'Unknown';
        }
      } else {
        if (['PAYMENT', 'PURCHASE'].includes(v.voucherType)) {
          const mainDr = v.entries.find(e => e.debitLedgerId && !e.debitLedger?.name.match(/Cash|Bank/i));
          particulars = mainDr?.debitLedger?.name || 'Multiple Accounts';
        } else if (['RECEIPT', 'SALES'].includes(v.voucherType)) {
          const mainCr = v.entries.find(e => e.creditLedgerId && !e.creditLedger?.name.match(/Cash|Bank/i));
          particulars = mainCr?.creditLedger?.name || 'Multiple Accounts';
        }
      }

      runningBalance += (debit - credit);
      runningWeight += (weightIn - weightOut);

      return {
        id: v.id,
        date: v.date,
        voucherNumber: v.voucherNumber,
        voucherType: v.voucherType,
        particulars,
        otherLedger,
        debit,
        credit,
        weightIn,
        weightOut,
        balance: runningBalance,
        weightBalance: runningWeight,
        branchName: v.branch?.name,
        narration: v.narration,
        totalAmount: v.totalAmount,
        details: v.entries.map(e => ({
          ledgerName: e.debitLedger?.name || e.creditLedger?.name,
          amount: parseFloat(e.amount),
          type: e.debitLedgerId ? 'DEBIT' : 'CREDIT',
          pureWeight: parseFloat(e.pureWeight || 0)
        }))
      };
    });

    res.json({
      startDate: start,
      endDate: end,
      openingBalance,
      openingWeight,
      dayBook,
      summary: {
        totalVouchers: vouchers.length,
        totalDebit: dayBook.reduce((sum, d) => sum + d.debit, 0),
        totalCredit: dayBook.reduce((sum, d) => sum + d.credit, 0),
        totalWeightIn: dayBook.reduce((sum, d) => sum + d.weightIn, 0),
        totalWeightOut: dayBook.reduce((sum, d) => sum + d.weightOut, 0)
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ==================== MIS REPORT (HIERARCHICAL) ====================

exports.getMISReport = async (req, res) => {
  try {
    let { startDate, endDate, branchId } = req.query;

    if (req.user.role !== 'admin' && req.user.branchType !== 'HEAD_OFFICE') {
      branchId = req.user.branchId?.toString();
    }
    const start = startDate ? new Date(startDate) : null;
    const end = endDate ? new Date(endDate) : new Date();
    const branch = parseBranchId(branchId);

    // 1. Fetch All Groups and Ledgers with Branch Balances
    const groups = await prisma.accountGroup.findMany({
      include: {
        ledgers: {
          include: { branchBalances: true }
        }
      },
      orderBy: { name: 'asc' }
    });

    // 2. Calculate All Ledger Balances
    const ledgerBalances = {};
    const voucherFilter = { status: 'POSTED' };
    if (branch) voucherFilter.branchId = branch;

    const allLedgers = groups.flatMap(g => g.ledgers);

    for (const ledger of allLedgers) {
      // Opening
      let staticOp = 0;
      if (branch) {
        const branchOp = ledger.branchBalances.find(b => b.branchId === branch);
        if (branchOp) {
          staticOp = (branchOp.balanceType === ledger.balanceType) ? parseFloat(branchOp.openingBalance) : -parseFloat(branchOp.openingBalance);
        }
      } else {
        const branchOpeningsSum = ledger.branchBalances.reduce((sum, bb) => {
          const amt = (bb.balanceType === ledger.balanceType) ? parseFloat(bb.openingBalance) : -parseFloat(bb.openingBalance);
          return sum + amt;
        }, 0);
        staticOp = parseFloat(ledger.openingBalance || 0) + branchOpeningsSum;
      }

      let opening = staticOp;
      if (start) {
        const preDebit = await prisma.journalEntry.aggregate({
          _sum: { amount: true },
          where: { debitLedgerId: ledger.id, voucher: { ...voucherFilter, date: { lt: start } } }
        });
        const preCredit = await prisma.journalEntry.aggregate({
          _sum: { amount: true },
          where: { creditLedgerId: ledger.id, voucher: { ...voucherFilter, date: { lt: start } } }
        });

        opening += (preDebit._sum.amount || 0) - (preCredit._sum.amount || 0);
      }

      // Period
      const pDebit = await prisma.journalEntry.aggregate({
        _sum: { amount: true },
        where: { debitLedgerId: ledger.id, voucher: { ...voucherFilter, date: { gte: start || new Date(0), lte: end } } }
      });
      const pCredit = await prisma.journalEntry.aggregate({
        _sum: { amount: true },
        where: { creditLedgerId: ledger.id, voucher: { ...voucherFilter, date: { gte: start || new Date(0), lte: end } } }
      });

      const debit = parseFloat(pDebit._sum.amount || 0);
      const credit = parseFloat(pCredit._sum.amount || 0);
      const closing = opening + debit - credit;

      ledgerBalances[ledger.id] = {
        id: ledger.id,
        name: ledger.name,
        opening,
        debit,
        credit,
        closing,
        type: 'LEDGER'
      };
    }

    // 3. Build Tree and Rollup
    const buildTree = (parentId = null) => {
      const childrenGroups = groups.filter(g => g.parentId === parentId);

      return childrenGroups.map(group => {
        const subItems = buildTree(group.id);
        const directLedgers = group.ledgers.map(l => ledgerBalances[l.id]);

        const allChildren = [...subItems, ...directLedgers];

        const opening = allChildren.reduce((sum, c) => sum + c.opening, 0);
        const debit = allChildren.reduce((sum, c) => sum + c.debit, 0);
        const credit = allChildren.reduce((sum, c) => sum + c.credit, 0);
        const closing = allChildren.reduce((sum, c) => sum + c.closing, 0);

        return {
          id: `group-${group.id}`,
          groupId: group.id,
          name: group.name,
          groupType: group.groupType,
          opening,
          debit,
          credit,
          closing,
          type: 'GROUP',
          children: allChildren.filter(c => Math.abs(c.closing) > 0.01 || c.debit > 0 || c.credit > 0)
        };
      }).filter(g => Math.abs(g.closing) > 0.01 || g.debit > 0 || g.credit > 0);
    };

    const tree = buildTree(null);

    res.json({
      report: tree,
      generatedAt: new Date(),
      filters: { start, end, branch }
    });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ==================== HELPER FUNCTIONS ====================

async function getProfitLossData(asOfDate, branchId) {
  try {
    const branch = parseBranchId(branchId);
    const ledgers = await prisma.ledger.findMany({
      where: {
        isActive: true,
        group: {
          groupType: {
            in: ['INCOME', 'EXPENSES']
          }
        }
      },
      include: {
        group: true
      }
    });

    let totalIncome = 0;
    let totalExpenses = 0;
    const branchNP = {};

    const start = new Date(0);
    const periodMoves = await fetchLedgerMovements(start, asOfDate);

    for (const ledger of ledgers) {
      let totalDr = 0;
      let totalCr = 0;
      let branches = {};
      
      const data = periodMoves[ledger.id];
      if (data) {
        if (branch) {
           const bId = branch.toString();
           totalDr = data.branches[bId]?.debit || 0;
           totalCr = data.branches[bId]?.credit || 0;
           branches[bId] = totalDr - totalCr;
        } else {
           totalDr = data.total.debit;
           totalCr = data.total.credit;
           Object.keys(data.branches).forEach(bId => {
             branches[bId] = (data.branches[bId]?.debit || 0) - (data.branches[bId]?.credit || 0);
           });
        }
      }
      
      const changeTotal = totalDr - totalCr;

      if (ledger.group.groupType === 'INCOME') {
        totalIncome += Math.abs(changeTotal);
      } else {
        totalExpenses += Math.abs(changeTotal);
      }

      Object.entries(branches).forEach(([bId, val]) => {
         const contribution = -parseFloat(val || 0);
         if (!branchNP[bId]) branchNP[bId] = 0;
         branchNP[bId] += contribution;
      });
    }

    // Include Closing Stock for Balance Sheet Asset recognition
    const closingStock = await calculateStockData(asOfDate, branchId);

    return {
      totalIncome,
      totalExpenses,
      netProfit: totalIncome - totalExpenses,
      branchData: branchNP,
      closingStock
    };
  } catch (err) {
    console.error('[getProfitLossData] Error:', err);
    throw err;
  }
}

async function calculateNetChange(ledgerId, startDate, endDate, branchId) {
  const branch = parseBranchId(branchId);
  if (branch) {
    const voucherFilter = { status: 'POSTED', branchId: branch };

    // Period Debit
    const debit = await prisma.journalEntry.aggregate({
      _sum: { amount: true },
      where: {
        debitLedgerId: ledgerId,
        voucher: {
          ...voucherFilter,
          date: { gte: startDate, lte: endDate }
        }
      }
    });

    // Period Credit
    const credit = await prisma.journalEntry.aggregate({
      _sum: { amount: true },
      where: {
        creditLedgerId: ledgerId,
        voucher: {
          ...voucherFilter,
          date: { gte: startDate, lte: endDate }
        }
      }
    });

    const val = parseFloat(debit._sum.amount || 0) - parseFloat(credit._sum.amount || 0);
    return { total: val, branches: { [branchId]: val } };
  }

  // Breakdown for all branches
  const breakdown = await prisma.$queryRaw`
    SELECT 
      v."branchId",
      SUM(CASE WHEN je."debitLedgerId" = ${ledgerId} THEN je."amount" ELSE 0 END) as debit,
      SUM(CASE WHEN je."creditLedgerId" = ${ledgerId} THEN je."amount" ELSE 0 END) as credit
    FROM "JournalEntry" je
    JOIN "Voucher" v ON je."voucherId" = v."id"
    WHERE (je."debitLedgerId" = ${ledgerId} OR je."creditLedgerId" = ${ledgerId})
      AND v."date" >= ${startDate} AND v."date" <= ${endDate}
      AND v."status" = 'POSTED'
    GROUP BY v."branchId"
  `;

  const branchBalances = {};
  let total = 0;

  breakdown.forEach(b => {
    const bId = b.branchId || 'null';
    const val = (parseFloat(b.debit || 0)) - (parseFloat(b.credit || 0));
    branchBalances[bId] = val;
    total += val;
  });

  return { total, branches: branchBalances };
}

exports.calculateClosingBalance = async function (ledgerId, asOfDate, branchId) {
  const branch = parseBranchId(branchId);
  const ledger = await prisma.ledger.findUnique({
    where: { id: ledgerId },
    include: {
      branchBalances: true
    }
  });
  if (!ledger) return { total: 0, branches: {} };

  // If specific branch filter is applied
  if (branch) {
    const bId = branch;
    const voucherFilter = { status: 'POSTED', branchId: bId };

    const debit = await prisma.journalEntry.aggregate({
      _sum: { amount: true },
      where: { debitLedgerId: ledgerId, voucher: { ...voucherFilter, date: { lte: asOfDate } } }
    });
    const credit = await prisma.journalEntry.aggregate({
      _sum: { amount: true },
      where: { creditLedgerId: ledgerId, voucher: { ...voucherFilter, date: { lte: asOfDate } } }
    });

    const totalDebit = parseFloat(debit._sum.amount || 0);
    const totalCredit = parseFloat(credit._sum.amount || 0);

    // Fetch branch-specific opening balance
    const branchOp = ledger.branchBalances.find(b => b.branchId === bId);
    let openingBalance = branchOp ? parseFloat(branchOp.openingBalance) : 0;
    const openingBalanceType = branchOp ? branchOp.balanceType : ledger.balanceType;

    let movement = 0;
    if (ledger.balanceType === 'CREDIT') {
      movement = totalCredit - totalDebit;
    } else {
      movement = totalDebit - totalCredit;
    }

    // Adjust opening balance if its type differs from ledger's primary type
    let adjustedOpening = openingBalance;
    if (openingBalanceType !== ledger.balanceType) {
      adjustedOpening = -openingBalance;
    }

    const total = adjustedOpening + movement;
    return { total, branches: { [branchId]: total } };
  }

  // If NO branch filter (All Branches), calculate breakdown
  const breakdown = await prisma.$queryRaw`
    SELECT 
      v."branchId",
      SUM(CASE WHEN je."debitLedgerId" = ${ledgerId} THEN je."amount" ELSE 0 END) as debit,
      SUM(CASE WHEN je."creditLedgerId" = ${ledgerId} THEN je."amount" ELSE 0 END) as credit
    FROM "JournalEntry" je
    JOIN "Voucher" v ON je."voucherId" = v."id"
    WHERE (je."debitLedgerId" = ${ledgerId} OR je."creditLedgerId" = ${ledgerId})
      AND v."date" <= ${asOfDate}
      AND v."status" = 'POSTED'
    GROUP BY v."branchId"
  `;

  const branchBalances = {};

  // 1. Initialize with Branch-wise Opening Balances
  ledger.branchBalances.forEach(bb => {
    const bId = bb.branchId.toString();
    const op = parseFloat(bb.openingBalance || 0);
    // Adjust if branch op type differs from ledger type
    branchBalances[bId] = (bb.balanceType === ledger.balanceType) ? op : -op;
  });

  // 2. Add Movements
  breakdown.forEach(b => {
    const bId = (b.branchId || 'null').toString();
    const mov = (ledger.balanceType === 'CREDIT')
      ? (parseFloat(b.credit || 0) - parseFloat(b.debit || 0))
      : (parseFloat(b.debit || 0) - parseFloat(b.credit || 0));

    branchBalances[bId] = (branchBalances[bId] || 0) + mov;
  });

  // 3. Add Global Legacy Opening Balance (if any)
  const globalOpening = parseFloat(ledger.openingBalance || 0);

  const totalBalance = Object.values(branchBalances).reduce((sum, val) => sum + val, 0) + globalOpening;

  return {
    total: totalBalance,
    branches: branchBalances
  };
}

// ==================== POSTED ENTRIES ====================

exports.getPostedEntries = async (req, res) => {
  try {
    const { startDate, endDate, branchId, ledgerId, searchTerm } = req.query;

    const start = startDate ? new Date(startDate) : new Date(new Date().setDate(new Date().getDate() - 30));
    start.setHours(0, 0, 0, 0);

    const end = endDate ? new Date(endDate) : new Date();
    end.setHours(23, 59, 59, 999);

    const where = {
      voucher: {
        date: { gte: start, lte: end },
        status: 'POSTED'
      }
    };

    // Branch filter
    if (req.user.role !== 'admin') {
      where.voucher.branchId = req.user.branchId;
    } else if (branchId) {
      where.voucher.branchId = parseInt(branchId);
    }

    // Ledger filter
    if (ledgerId) {
      where.OR = [
        { debitLedgerId: parseInt(ledgerId) },
        { creditLedgerId: parseInt(ledgerId) }
      ];
    }

    // Search term (Narration or Voucher Number)
    if (searchTerm) {
      where.OR = [
        { description: { contains: searchTerm, mode: 'insensitive' } },
        { voucher: { voucherNumber: { contains: searchTerm, mode: 'insensitive' } } },
        { voucher: { narration: { contains: searchTerm, mode: 'insensitive' } } }
      ];
    }

    const entries = await prisma.journalEntry.findMany({
      where,
      include: {
        voucher: {
          include: {
            creator: {
              select: { name: true, username: true }
            }
          }
        },
        debitLedger: { select: { name: true, id: true } },
        creditLedger: { select: { name: true, id: true } }
      },
      orderBy: {
        voucher: { date: 'desc' }
      }
    });

    // Calculate totals
    const totals = entries.reduce((acc, entry) => {
      acc.totalDebit += entry.debitLedgerId ? parseFloat(entry.amount || 0) : 0;
      acc.totalCredit += entry.creditLedgerId ? parseFloat(entry.amount || 0) : 0;
      return acc;
    }, { totalDebit: 0, totalCredit: 0 });

    res.json({
      entries,
      totals,
      filters: { start, end, branchId, ledgerId }
    });
  } catch (err) {
    console.error("Error in getPostedEntries:", err);
    res.status(500).json({ error: err.message });
  }
};
