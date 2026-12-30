import assert from 'node:assert/strict';
import {
  commercialRates as rates,
  lotQuoteMessage,
  priceBRL,
  quoteLot,
} from '../src/commercial.ts';

for (const [tier, monthly, annual, bonus] of [
  ['standard', 50, 500, 80],
  ['premium', 80, 800, 140],
]) {
  assert.equal(rates.lots[tier].monthly, monthly);
  assert.equal(rates.lots[tier].annual, annual);
  for (const [building, setup] of [
    ['generic', 100],
    ['custom', 150],
  ]) {
    const month = quoteLot(tier, 'monthly', building);
    assert.equal(month.total, monthly + setup);
    assert.equal(month.setup, setup);
    assert.equal(month.waiverAvailable, true);
    assert.equal(month.totalIfWaived, monthly);
    for (const period of ['monthly', 'annual']) {
      const quote = quoteLot(tier, period, building);
      assert.equal(quote.total, rates.lots[tier][period] + setup);
      assert.equal(quote.totalIfWaived, rates.lots[tier][period]);
      assert.equal(quote.installment, annual / 2);
      assert.equal(quote.annualRegular, monthly * 12);
      assert.equal(quote.annualSavings, monthly * 12 - annual);
      assert.equal(quote.launchBonusValue, bonus);
      for (const website of ['yes', 'no']) {
        const message = lotQuoteMessage({ code: 'A01', tier }, period, building, website);
        assert.ok(message.includes('A01'));
        assert.ok(message.includes(rates.buildings[building].name));
        assert.ok(message.includes('Implantação: ' + priceBRL(setup)));
        assert.ok(message.includes('site próprio? ' + (website === 'yes' ? 'Sim' : 'Não')));
        const totalLabel =
          period === 'annual'
            ? 'Valor total do plano anual (com implantação): '
            : 'Valor do primeiro mês (com implantação): ';
        assert.ok(message.includes(totalLabel + priceBRL(quote.total)));
        if (period === 'annual') {
          assert.ok(
            message.includes('Pagamento do plano anual: até 2x de ' + priceBRL(quote.installment)),
          );
          assert.ok(!message.includes('Valor do primeiro mês'));
        } else {
          assert.ok(!message.includes('Pagamento do plano anual'));
        }
        assert.ok(message.includes('se contratar uma página de apresentação'));
        assert.ok(message.includes('Desenvolvimento sob orçamento'));
        assert.ok(message.includes('2 meses'));
        assert.ok(!/LP Essencial|LP Interativa|LP Experiência|Landing page:/.test(message));
      }
    }
  }
}
assert.equal(quoteLot('standard', 'monthly', 'custom').launchBonus, 'outdoor');
assert.equal(quoteLot('premium', 'monthly', 'generic').launchBonus, 'outdoor + avião puxa-faixa');
assert.ok(!('landingPages' in rates), 'Website prices must stay outside the public city config');
console.log(
  'Commercial plans, actual launch discounts, conditional waiver and website lead validated.',
);
