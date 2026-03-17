const { getBalanceSheet } = require('./controllers/accountingReportsController');

const req = {
  query: {
    asOfDate: '2026-03-17',
    branchId: 'null'
  },
  user: {
    role: 'admin',
    branchType: 'HEAD_OFFICE'
  }
};

const res = {
  status: function(code) {
    this.statusCode = code;
    return this;
  },
  json: function(data) {
    console.log(`Status: ${this.statusCode}`);
    if (this.statusCode === 500) {
      console.error('500 Error Data:', data);
    } else {
      console.log('Success (keys):', Object.keys(data));
    }
  }
};

async function test() {
  try {
    console.log('Calling getBalanceSheet...');
    await getBalanceSheet(req, res);
  } catch (error) {
    console.error('Uncaught Error in test:', error);
  }
}

test();
