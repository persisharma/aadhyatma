import type { Graha } from '@/panchang/kundali';
import type { DignityBucket } from '@/panchang/narrative/types';

// V4 short forms of the corresponding reviewed house × strength readings.
// The last line is an editorial example, separate from counted chart facts.
export const readingExamples: Record<Graha, {
  house: number; bucket: DignityBucket;
  titleHi: string; titleEn: string;
  helpHi: string; helpEn: string;
  careHi: string; careEn: string;
  stepHi: string; stepEn: string;
}> = {
  sun: {
    house: 10, bucket: 'weak', titleHi: 'काम में नेतृत्व', titleEn: 'Leadership at work',
    helpHi: 'पहचान मिलने में समय लगे तो भी ज़िम्मेदारी निभाकर भरोसा जीत सकते हैं।',
    helpEn: 'Taking responsibility can help you earn trust, even if recognition comes slowly.',
    careHi: 'नेतृत्व करते समय कम बोलने वाले साथी का योगदान छूट सकता है।',
    careEn: 'When you lead, it’s easy to overlook a quieter teammate’s contribution.',
    stepHi: 'अगली बैठक में किसी साथी का नाम लेकर उनके योगदान की सराहना करें।',
    stepEn: 'In your next meeting, name a teammate and say what they contributed.',
  },
  moon: {
    house: 6, bucket: 'friendly', titleHi: 'दूसरों की मदद', titleEn: 'Helping others',
    helpHi: 'साथी की ज़रूरत आपको जल्दी समझ आ सकती है।',
    helpEn: 'You may notice when a colleague needs help.',
    careHi: 'दूसरों की चिंता में अपने काम के लिए कम समय बच सकता है।',
    careEn: 'Carrying everyone’s worries can leave little time for your own work.',
    stepHi: 'मदद करते समय बता दें कि कितना समय दे सकते हैं।',
    stepEn: 'When offering help, say how much time you can give.',
  },
  mars: {
    house: 8, bucket: 'friendly', titleHi: 'अचानक बदलाव', titleEn: 'Handling surprises',
    helpHi: 'योजना बदलने पर आपका साहस काम आ सकता है।',
    helpEn: 'Courage can help you stay engaged when plans change.',
    careHi: 'जल्दबाज़ी से उलझन बढ़ सकती है।',
    careEn: 'Acting too quickly can add to the confusion.',
    stepHi: 'जवाब देने से पहले देखें कि क्या आपके हाथ में है और क्या नहीं।',
    stepEn: 'Before you respond, separate what you can change from what you cannot.',
  },
  mercury: {
    house: 11, bucket: 'neutral', titleHi: 'काम पूरा करना', titleEn: 'Following through',
    helpHi: 'परिचित लोगों से बातचीत के ज़रिए नए अवसर मिल सकते हैं।',
    helpEn: 'Conversations with people you know may open new opportunities.',
    careHi: 'कई अच्छी संभावनाओं के बीच ध्यान बँट सकता है।',
    careEn: 'Several promising ideas can pull your attention in different directions.',
    stepHi: 'नए काम से पहले किसी एक अधूरी बातचीत को आगे बढ़ाएँ।',
    stepEn: 'Choose one conversation to follow up on before starting another project.',
  },
  jupiter: {
    house: 7, bucket: 'strong', titleHi: 'रिश्तों में साझेदारी', titleEn: 'Partnerships',
    helpHi: 'उदारता और साथ निभाने का भाव रिश्ते में भरोसा बढ़ा सकते हैं।',
    helpEn: 'Generosity and loyalty can help you build trust with a partner.',
    careHi: 'उनका साथ रोज़ मिलने पर उसका मोल या अपनी ज़रूरत कहना भूल सकते हैं।',
    careEn: 'You may take their support for granted or leave your own needs unsaid.',
    stepHi: 'किसी एक बात के लिए उनका आभार जताएँ और अपनी एक ज़रूरत भी बताएँ।',
    stepEn: 'Thank them for one specific thing, then share one thing you need.',
  },
  venus: {
    house: 10, bucket: 'strong', titleHi: 'रचनात्मक काम', titleEn: 'Creative work',
    helpHi: 'बारीकियों की समझ आपके काम में दिख सकती है।',
    helpEn: 'A good eye for detail can show in your work.',
    careHi: 'प्रस्तुति पर ज़्यादा ध्यान देने से मूल काम पीछे रह सकता है।',
    careEn: 'A polished presentation can distract from the work underneath.',
    stepHi: 'जिस हुनर से पहचान बनाना चाहते हैं, उसका अभ्यास करें।',
    stepEn: 'Practise one skill you want your work to be known for.',
  },
  saturn: {
    house: 3, bucket: 'neutral', titleHi: 'नियमित प्रयास', titleEn: 'Steady effort',
    helpHi: 'कठिन काम में धैर्य आपको आगे बढ़ने में मदद कर सकता है।',
    helpEn: 'Patience can help you keep going with a demanding task.',
    careHi: 'बहुत बड़ा संकल्प निभाना कठिन हो सकता है।',
    careEn: 'A big commitment may be harder to sustain than expected.',
    stepHi: 'एक छोटा काम चुनें जिसे कल भी दोहरा सकें।',
    stepEn: 'Pick one small task you can repeat tomorrow.',
  },
  rahu: {
    house: 4, bucket: 'neutral', titleHi: 'घर और अपनापन', titleEn: 'Feeling at home',
    helpHi: 'नई जगह में भी घर बसाने की क्षमता हो सकती है।',
    helpEn: 'You may find it easier to build a home in a new place.',
    careHi: 'बार-बार बदलाव से मन बेचैन हो सकता है।',
    careEn: 'Frequent changes may leave you feeling unsettled.',
    stepHi: 'जगह बदलने पर एक परिचित दिनचर्या बनाए रखें।',
    stepEn: 'Keep one familiar routine when your surroundings change.',
  },
  ketu: {
    house: 10, bucket: 'neutral', titleHi: 'काम की दिशा', titleEn: 'Finding direction',
    helpHi: 'प्रशंसा से अलग काम करने में ही आनंद मिल सकता है।',
    helpEn: 'You may enjoy the craft even without public recognition.',
    careHi: 'दूसरों से तुलना करने पर अपनी दिशा अस्पष्ट लग सकती है।',
    careEn: 'Comparing career paths can make your own direction feel unclear.',
    stepHi: 'सोचें कि कौन सा काम आप बिना प्रशंसा के भी करना चाहेंगे।',
    stepEn: 'Name one part of your work you would keep doing without praise.',
  },
};
