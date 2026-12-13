import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'soccer-table:football-charts-budget';
/** API 키 없을 때 하루 FC API 호출 상한 (IP 한도 25 대비 여유) */
export const FC_DAILY_LIMIT_WITHOUT_KEY = 8;

type BudgetRecord = {
  utcDay: string;
  count: number;
};

function utcDayString(): string {
  return new Date().toISOString().slice(0, 10);
}

async function readBudget(): Promise<BudgetRecord> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { utcDay: utcDayString(), count: 0 };
    }
    return JSON.parse(raw) as BudgetRecord;
  } catch {
    return { utcDay: utcDayString(), count: 0 };
  }
}

export async function canCallFootballCharts(hasApiKey: boolean): Promise<boolean> {
  if (hasApiKey) {
    return true;
  }
  const budget = await readBudget();
  const today = utcDayString();
  if (budget.utcDay !== today) {
    return true;
  }
  return budget.count < FC_DAILY_LIMIT_WITHOUT_KEY;
}

export async function recordFootballChartsCalls(
  callCount: number,
  hasApiKey: boolean,
): Promise<void> {
  if (hasApiKey || callCount <= 0) {
    return;
  }
  const budget = await readBudget();
  const today = utcDayString();
  const next: BudgetRecord =
    budget.utcDay === today
      ? { utcDay: today, count: budget.count + callCount }
      : { utcDay: today, count: callCount };
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}