// 仅收录完整的中英对照短语。没有对应条目时交由调用方处理。
(() => {
  'use strict';

  const pairs = [
    // 问候与日常沟通
    ['你好！', 'Hello!'],
    ['你好，世界！', 'Hello, world!'],
    ['你好吗？', 'How are you?'],
    ['我很好，谢谢。', "I'm fine, thank you."],
    ['谢谢！', 'Thank you!'],
    ['非常感谢！', 'Thank you very much!'],
    ['不客气。', "You're welcome."],
    ['欢迎！', 'Welcome!'],
    ['欢迎回来！', 'Welcome back!'],
    ['祝你有美好的一天！', 'Have a nice day!'],
    ['早上好！', 'Good morning!'],
    ['下午好！', 'Good afternoon!'],
    ['晚上好！', 'Good evening!'],
    ['晚安！', 'Good night!'],
    ['很高兴认识你。', 'Glad to meet you.'],
    ['很高兴见到你。', 'Nice to meet you.'],
    ['好久不见！', 'Long time no see!'],
    ['再见！', 'Goodbye!'],
    ['明天见！', 'See you tomorrow!'],
    ['周末愉快！', 'Have a great weekend!'],
    ['对不起。', "I'm sorry."],
    ['没问题。', 'No problem.'],
    ['请稍等。', 'One moment, please.'],
    ['你能帮我吗？', 'Can you help me?'],
    ['我能帮你什么忙？', 'How can I help you?'],
    ['请再说一遍。', 'Please say that again.'],
    ['我明白了。', 'I understand.'],
    ['你觉得怎么样？', 'What do you think?'],
    ['我同意。', 'I agree.'],
    ['我会尽快回复你。', "I'll get back to you as soon as possible."],
    ['感谢你的耐心等待。', 'Thank you for your patience.'],
    ['期待你的回复。', 'I look forward to your reply.'],

    // 节日与派对
    ['新年快乐！', 'Happy New Year!'],
    ['圣诞快乐！', 'Merry Christmas!'],
    ['情人节快乐！', "Happy Valentine's Day!"],
    ['生日快乐！', 'Happy birthday!'],
    ['毕业快乐！', 'Happy graduation!'],
    ['纪念日快乐！', 'Happy anniversary!'],
    ['恭喜你！', 'Congratulations!'],
    ['你做到了！', 'You did it!'],
    ['毕业派对', 'Graduation party'],
    ['生日派对', 'Birthday party'],
    ['迎婴派对', 'Baby shower'],
    ['婚礼装饰', 'Wedding decorations'],
    ['派对用品', 'Party supplies'],
    ['气球花环', 'Balloon garland'],
    ['气球拱门', 'Balloon arch'],
    ['气球束', 'Balloon bouquet'],
    ['乳胶气球', 'Latex balloons'],
    ['铝膜气球', 'Foil balloons'],
    ['心形气球', 'Heart-shaped balloons'],
    ['亮片气球', 'Confetti balloons'],
    ['数字气球', 'Number balloons'],
    ['字母气球', 'Letter balloons'],
    ['珠光白气球', 'Pearl white balloons'],
    ['香槟金气球', 'Champagne gold balloons'],
    ['气球打气筒', 'Balloon pump'],
    ['请勿过度充气。', 'Do not overinflate.'],
    ['这些气球可以充氦气吗？', 'Can these balloons be filled with helium?'],

    // 采购、订单与物流
    ['请确认样品颜色。', 'Please confirm the sample color.'],
    ['请确认交货日期。', 'Please confirm the delivery date.'],
    ['请确认订单数量。', 'Please confirm the order quantity.'],
    ['请确认收货地址。', 'Please confirm the shipping address.'],
    ['请发一份报价单。', 'Please send a quotation.'],
    ['单价是多少？', 'What is the unit price?'],
    ['最低起订量是多少？', 'What is the minimum order quantity?'],
    ['这个价格包含运费吗？', 'Does this price include shipping?'],
    ['运费是多少？', 'How much is shipping?'],
    ['有现货吗？', 'Is it in stock?'],
    ['什么时候补货？', 'When will it be back in stock?'],
    ['可以寄一个样品吗？', 'Could you send a sample?'],
    ['样品已经收到。', 'We have received the sample.'],
    ['请先寄样品。', 'Please send a sample first.'],
    ['生产需要多长时间？', 'How long does production take?'],
    ['什么时候可以发货？', 'When can you ship the order?'],
    ['请提供物流单号。', 'Please provide the tracking number.'],
    ['订单已发货。', 'Your order has shipped.'],
    ['包裹已送达。', 'The package has been delivered.'],
    ['请检查包装。', 'Please check the packaging.'],
    ['请提供包装尺寸。', 'Please provide the package dimensions.'],
    ['每箱多少套？', 'How many sets are in each carton?'],
    ['请提供发票。', 'Please provide an invoice.'],
    ['请更新库存。', 'Please update the inventory.'],
    ['商品详情页', 'Product detail page'],
    ['搜索关键词', 'Search keywords'],
    ['广告预算', 'Advertising budget'],
    ['转化率', 'Conversion rate'],

    // 产品拍摄与视觉设计
    ['产品拍摄', 'Product photography'],
    ['产品主图', 'Main product image'],
    ['产品尺寸', 'Product dimensions'],
    ['包装清单', 'Package contents'],
    ['请使用纯白背景。', 'Please use a pure white background.'],
    ['请使用自然光。', 'Please use natural light.'],
    ['请拍一张特写。', 'Please take a close-up shot.'],
    ['请拍摄产品背面。', 'Please photograph the back of the product.'],
    ['请保持原来的构图。', 'Please keep the original composition.'],
    ['请保持气球大小一致。', 'Please keep the balloons the same size.'],
    ['请把图片调亮一点。', 'Please make the image a little brighter.'],
    ['请去掉背景。', 'Please remove the background.'],
    ['请将图片裁成正方形。', 'Please crop the image to a square.'],
    ['请发送高清图片。', 'Please send high-resolution images.'],
    ['请发送原始文件。', 'Please send the original files.'],
    ['其他部分保持不变。', 'Leave everything else unchanged.'],

    // 桌面工具
    ['黑洞', 'Black hole'],
    ['黑洞悬浮球', 'Black Hole Floating Ball'],
    ['悬浮球', 'Floating ball'],
    ['桌面私人助理', 'Personal desktop assistant'],
    ['环形菜单', 'Radial menu'],
    ['隐藏到托盘', 'Hide to system tray'],
    ['始终置顶', 'Always on top'],
    ['复制到剪贴板', 'Copy to clipboard'],
    ['离线翻译', 'Offline translation'],
    ['保存更改', 'Save changes'],
    ['导出数据', 'Export data'],
    ['导入数据', 'Import data']
  ];

  // 兼容全半角、弯引号和可省略的句末标点，不分词，也不做子串匹配。
  function key(text, lang) {
    const normalized = text.normalize('NFKC').trim().toLowerCase()
      .replace(/[‘’]/g, "'")
      .replace(/[.!?。]+$/, '')
      .replace(/\s*,\s*/g, lang === 'zh' ? '' : ' ')
      .replace(/\s+/g, ' ');
    return normalized.trim();
  }

  const zhToEn = new Map();
  const enToZh = new Map();
  for (const [zh, en] of pairs) {
    zhToEn.set(key(zh, 'zh'), en);
    enToZh.set(key(en, 'en'), zh);
  }

  window.phraseLookup = (text, from, to) => {
    if (typeof text !== 'string') return null;
    if (from === 'zh' && to === 'en') return zhToEn.get(key(text, from)) ?? null;
    if (from === 'en' && to === 'zh') return enToZh.get(key(text, from)) ?? null;
    return null;
  };
})();
