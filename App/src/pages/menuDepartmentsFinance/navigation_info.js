import { navigationInfo as sharedNavigationInfo } from '../menuDepartmentShared/navigation_info.js';
import { onClickPositionRequirementsCard } from '../menuDepartmentShared/card_callbacks.js';

const financePositionCard = (cardId, positionTitle) => ({
  cardId,
  callback: onClickPositionRequirementsCard,
  callbackArgs: [{
    departmentKey: "finance",
    departmentName: "Finance",
    positionTitle
  }]
});

export const navigationInfo = [
  ...sharedNavigationInfo,
  financePositionCard("accounts-playable-accountant--card", "Accounts Payable Accountant"),
  financePositionCard("accounts-recievable-accountant--card", "Accounts Receivable Accountant"),
  financePositionCard("fp-analyst--card", "FP&A Analyst"),
  financePositionCard("head-finance-administration--card", "Head of Finance and Administration")
];
