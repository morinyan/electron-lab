/** One quotation example shared by the renderer and the persisted business workspace. */
export const businessSheetSample: string[][] = [
  ['品项', '单价', '数量', '小计', '折扣', '实付'],
  ['教材', '49', '2', '=B2*C2', '10', '=D2-E2'],
  ['键盘', '199', '1', '=B3*C3', '0', '=D3-E3'],
  ['耳机', '129', '1', '=B4*C4', '20', '=D4-E4'],
  ['汇总', '=AVG(B2:B4)', '=SUM(C2:C4)', '=SUM(D2:D4)', '=SUM(E2:E4)', '=SUM(F2:F4)'],
];
