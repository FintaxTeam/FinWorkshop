import { getWorkshop,DEFAULT_WORKSHOP_ID } from './db.js';
import { executeOdoo } from './odoo.js';
import { transaction } from './workflows.js';
import { businessError } from './accounting.js';

const legacy=new Set(['00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002']);
export async function companyForWorkshop(wid){
  wid=wid||DEFAULT_WORKSHOP_ID;
  const workshop=await getWorkshop(wid);
  const id=Number(workshop?.settings?.odooCompanyId||0);
  if(!id&&!legacy.has(wid))throw Object.assign(new Error('Chưa khởi tạo công ty Odoo riêng cho doanh nghiệp.'),{code:'PENDING_MAPPING'});
  const [company]=await executeOdoo('res.company','search_read',[id?[['id','=',id]]:[]],{fields:['id','name','currency_id'],limit:1});
  if(!company)throw Object.assign(new Error('Không tìm thấy công ty Odoo đã ánh xạ.'),{code:'PENDING_MAPPING'});
  return company;
}

async function ensureCompanyAccounting(companyId, currencyId, workshopName) {
  const ctx = { allowed_company_ids: [companyId] };
  const summary = { chartLoaded: false, accountsCreated: 0, journalsCreated: 0, pricelistCreated: false };

  // 1. Check existing Chart of Accounts for this company
  let existingAccounts = await executeOdoo('account.account', 'search_read', [[['company_id', '=', companyId]]], { fields: ['id', 'code', 'account_type'], limit: 50, context: ctx });
  if (!existingAccounts?.length) {
    // Try loading Vietnam or default chart template on Odoo 16 first
    try {
      const templates = await executeOdoo('account.chart.template', 'search_read', [[['visible', '=', true]]], { fields: ['id', 'name'], limit: 20, context: ctx });
      const vnTemplate = templates?.find((t) => /vietnam|vn|tt200|tt133/i.test(String(t.name || ''))) || templates?.[0];
      if (vnTemplate) {
        await executeOdoo('account.chart.template', 'try_loading', [[vnTemplate.id], companyId], { context: ctx });
        summary.chartLoaded = true;
      }
    } catch (err) {
      console.warn(`Odoo chart template auto-load skipped for company ${companyId}: ${err.message}`);
    }
    existingAccounts = await executeOdoo('account.account', 'search_read', [[['company_id', '=', companyId]]], { fields: ['id', 'code', 'account_type'], limit: 50, context: ctx });
  }

  // 2. Fallback: ensure minimal Vietnamese core accounts exist (1111, 1121, 131, 331, 5111, 632)
  const haveCode = (code) => existingAccounts?.some((a) => String(a.code) === code);
  const coreAccounts = [
    { code: '1111', name: 'Tiền mặt VNĐ', account_type: 'asset_cash', reconcile: false },
    { code: '1121', name: 'Tiền gửi ngân hàng VNĐ', account_type: 'asset_cash', reconcile: false },
    { code: '131', name: 'Phải thu khách hàng', account_type: 'asset_receivable', reconcile: true },
    { code: '331', name: 'Phải trả nhà cung cấp', account_type: 'liability_payable', reconcile: true },
    { code: '5111', name: 'Doanh thu bán hàng', account_type: 'income', reconcile: false },
    { code: '632', name: 'Giá vốn hàng bán & Chi phí', account_type: 'expense', reconcile: false },
  ];
  for (const acc of coreAccounts) {
    if (!haveCode(acc.code)) {
      try {
        await executeOdoo('account.account', 'create', [{ ...acc, company_id: companyId }], { context: ctx });
        summary.accountsCreated += 1;
      } catch (err) {
        console.warn(`Could not create Odoo account ${acc.code} for company ${companyId}: ${err.message}`);
      }
    }
  }

  // 3. Ensure 4 core journals exist (sale, purchase, cash, bank)
  const existingJournals = await executeOdoo('account.journal', 'search_read', [[['company_id', '=', companyId]]], { fields: ['id', 'type', 'code'], limit: 30, context: ctx });
  const hasJournalType = (type) => existingJournals?.some((j) => j.type === type);
  const coreJournals = [
    { name: 'Hóa đơn bán hàng', code: 'SALE', type: 'sale' },
    { name: 'Hóa đơn mua hàng', code: 'PURC', type: 'purchase' },
    { name: 'Quỹ tiền mặt', code: 'CSH1', type: 'cash' },
    { name: 'Tài khoản ngân hàng', code: 'BNK1', type: 'bank' },
  ];
  for (const j of coreJournals) {
    if (!hasJournalType(j.type)) {
      try {
        await executeOdoo('account.journal', 'create', [{ ...j, company_id: companyId, currency_id: currencyId }], { context: ctx });
        summary.journalsCreated += 1;
      } catch (err) {
        console.warn(`Could not create Odoo journal ${j.type} for company ${companyId}: ${err.message}`);
      }
    }
  }

  // 4. Ensure VND pricelist exists for this company
  const pricelists = await executeOdoo('product.pricelist', 'search_read', [[['currency_id', '=', currencyId], ['company_id', '=', companyId]]], { fields: ['id'], limit: 1, context: ctx });
  if (!pricelists?.length) {
    try {
      await executeOdoo('product.pricelist', 'create', [{ name: `Bảng giá VNĐ · ${workshopName}`, currency_id: currencyId, company_id: companyId }], { context: ctx });
      summary.pricelistCreated = true;
    } catch (err) {
      console.warn(`Could not create Odoo pricelist for company ${companyId}: ${err.message}`);
    }
  }
  return summary;
}

export async function provisionCompany(actor){
  if(actor.role!=='OWNER')throw businessError('Chủ doanh nghiệp khởi tạo ERP.',403);
  if(legacy.has(actor.workshopId))return companyForWorkshop(actor.workshopId);
  return transaction(actor.workshopId,async connection=>{
    const [rows]=await connection.query('SELECT name,settings FROM workshops WHERE id=? FOR UPDATE',[actor.workshopId]);
    const workshop=rows[0];if(!workshop)throw businessError('Doanh nghiệp không tồn tại.',404);
    const [currency]=await executeOdoo('res.currency','search_read',[[['name','=','VND']]],{fields:['id','active'],limit:1,context:{active_test:false}});
    if(!currency)throw businessError('Odoo chưa có tiền tệ VND.',409);
    if(!currency.active)await executeOdoo('res.currency','write',[[currency.id],{active:true}]);
    let id=Number(workshop.settings?.odooCompanyId||0);
    if(!id){
      const key=`fintax.company.${actor.workshopId}`;
      id=Number(await executeOdoo('ir.config_parameter','get_param',[key])||0);
      if(!id){
        const [country]=await executeOdoo('res.country','search_read',[[['code','=','VN']]],{fields:['id'],limit:1});
        id=Number(await executeOdoo('res.company','create',[{name:`FinWorkshop · ${workshop.name}`,currency_id:currency.id,...(country?{country_id:country.id}:{})}]));
        await executeOdoo('ir.config_parameter','set_param',[key,String(id)]);
      }
      const settings={...workshop.settings,odooCompanyId:id};
      await connection.query('UPDATE workshops SET settings=CAST(? AS JSON) WHERE id=?',[JSON.stringify(settings),actor.workshopId]);
    }
    const accounting=await ensureCompanyAccounting(id,currency.id,workshop.name);
    return {id,name:workshop.name,currency:'VND',accounting,message:'Đã khởi tạo công ty Odoo riêng bằng VNĐ kèm hệ thống tài khoản, 4 sổ nhật ký và bảng giá.'};
  });
}
