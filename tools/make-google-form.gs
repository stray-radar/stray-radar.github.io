// 浪浪雷達後測問卷：在 script.google.com 新增專案，整段貼上，按「執行」。
// 跑完會在「執行記錄」印出兩個連結：①編輯表單 ②要貼回浪浪雷達後台的「預先填入」連結。
function makeStrayRadarForm() {
  const form = FormApp.create('浪浪雷達使用後問卷');
  form.setDescription('謝謝你這段時間幫忙記錄校園狗狗！花 2～3 分鐘告訴我們你的使用感受，資料只用於改善 App 與研究。');
  form.setCollectEmail(false);

  const q1 = form.addMultipleChoiceItem().setTitle('你有成功因為這個應用程式避開狗狗嗎？').setRequired(true);
  q1.setChoiceValues(['有，好幾次', '有，一兩次', '沒有', '沒遇過需要避開的情況']);
  form.addScaleItem().setTitle('你在規劃路線前打開應用程式的意願多高？').setBounds(1, 5).setLabels('非常低', '非常高').setRequired(true);
  form.addMultipleChoiceItem().setTitle('你的回報頻率').setChoiceValues(['幾乎每天', '一週幾次', '一週一次', '很少', '沒有回報過']).setRequired(true);
  form.addMultipleChoiceItem().setTitle('你對這個應用程式的使用頻率').setChoiceValues(['幾乎每天', '一週幾次', '一週一次', '很少打開']).setRequired(true);
  form.addCheckboxItem().setTitle('你比較常使用哪些功能？（可複選）').setChoiceValues(['拍照回報', '看狗狗足跡地圖', '所有人的回報列表', '離最近的狗狗', '散步', '狗狗通報', '緊急電話']);
  form.addParagraphTextItem().setTitle('使用時最麻煩、最卡的地方是什麼？');
  form.addParagraphTextItem().setTitle('你希望浪浪雷達增加或改變什麼？');

  // 願意訪談 → 跳到聯絡方式；不願意 → 直接到最後
  const interview = form.addMultipleChoiceItem().setTitle('願意接受 20～30 分鐘的訪談，分享更多使用經驗嗎？').setRequired(true);
  const uid = form.addTextItem().setTitle('使用者代號（自動帶入，請不要修改）').setHelpText('用來把你的回答和 App 使用紀錄對起來；不會顯示你的身分。');
  const contactPage = form.addPageBreakItem().setTitle('訪談聯絡方式');
  form.addTextItem().setTitle('請留下聯絡方式（LINE ID、電話或 Email）').setRequired(true);
  interview.setChoices([
    interview.createChoice('願意', contactPage),
    interview.createChoice('不願意', FormApp.PageNavigationType.SUBMIT)
  ]);

  // 回覆存到試算表
  const ss = SpreadsheetApp.create('浪浪雷達使用後問卷（回覆）');
  form.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId());

  const pre = form.createResponse().withItemResponse(uid.createResponse('UID')).toPrefilledUrl();
  Logger.log('① 編輯表單：' + form.getEditUrl());
  Logger.log('② 貼回浪浪雷達後台的連結：' + pre);
  Logger.log('③ 回覆試算表：' + ss.getUrl());
}
