// As in community-story.js, coordinates stand for regions in a source account.
// A crossing or a trading connection does not establish a migration corridor.
// The final number is a one-based reference in the corresponding profile.
export const moreRoutes = {
  // Named places in settlement narratives. Several have competing versions.
  gangai: [
    'West Bengal', 'Jhapa and Morang', [88.51, 26.56], [87.79, 26.56],
    'Settlement account',
    'The national foundation cites Gautam and Thapa-Magar on movement from West Bengal into Nepal. It identifies Jhapa and Morang as centres of Gangai settlement. The account gives a rough age for this movement but no departure village.', 1,
  ],
  thami: [
    'Simraungadh', 'Dolakha hills', [85.12, 26.89], [86.04, 27.68],
    'Settlement tradition',
    'One account describes a journey uphill from Simraungadh to Dolakha. Another places an earlier home in the eastern hills. The foundation reports both versions and says neither has been established by historical evidence.', 1,
  ],
  sunuwar: [
    'Simraungadh', 'Wallo Kirat', [85.12, 26.89], [86.23, 27.46],
    'Disputed account',
    'Sharma and Pandey describe an ascent from Simraungadh. The foundation favours a different account pointing to Tibet. The second marker represents the hills between the Khimti and Likhu rivers where the foundation locates Koĩts settlements.', 1,
  ],
  majhi: [
    'Mithila', 'Middle hills', [85.95, 26.73], [85.95, 27.39],
    'Oral tradition',
    'One tradition collected by Rai and Majhi describes people coming from India through Mithila and continuing into the middle hills. The map shows that last stretch in broad terms. The story gives no particular crossing or hill village.', 1,
  ],
  dura: [
    'Western Nepal', 'Duradanda', [83.08, 28.43], [84.31, 28.15],
    'Community tradition',
    'The foundation records a community account of several stops in western Nepal before settlement at Duradanda in Lamjung. The western marker gives only a direction. Other traditions disagree about where the longer journey began.', 1,
  ],
  tamang: [
    'Tibetan side', 'Hills around the valley', [85.49, 28.68], [85.19, 27.88],
    'Story of the riders',
    'One oral account tells of riders who crossed the Himalaya during the expansion of Songtsen Gampo’s kingdom and stayed in the hills. The markers give the broad setting of this story about the Tamang name. The account identifies no particular pass.', 1,
  ],
  'punjabi-sikh': [
    'Tibet', 'Kathmandu', [85.58, 28.81], [85.31, 27.72],
    'Shrine tradition · 1516',
    'A devotional account associated with Guru Nanak Math places Guru Nanak in Kathmandu on his return from Tibet. The year belongs to the shrine tradition. The story concerns one religious journey and leaves the settlement history of Sikh families open.', 1,
  ],

  // Household moves and changes in settlement, distinct from census flow totals.
  'mugal-mugum': [
    'Mugu Karan', 'Jumla district', [82.32, 29.64], [82.17, 29.28],
    'Neighbouring districts',
    'The foundation names Jumla as a destination for some of the small number of people who left the Mugu Karan settlements. Others moved farther away to Kathmandu. The account uses Mugali, a name that overlaps with Mugum and Karmarong in local use.', 1,
  ],
  'tin-gaunle-thakali': [
    'Panch Gaun', 'Pokhara', [83.71, 28.76], [83.99, 28.21],
    'Urban settlement',
    'The foundation connects migration from the villages of Syang, Chimang and Thini with hotel work and commerce in towns. It points to the service society’s Pokhara headquarters as a clue to the importance of that city. It also names Kathmandu.', 1,
  ],
  walung: [
    'Olangchung Gola', 'Kathmandu', [87.78, 27.68], [85.32, 27.71],
    'Movement to the capital',
    'In its account of the upper Tamor settlement, the foundation describes Walung families moving to Kathmandu. It also notes that some families use other names on official documents. The account does not date a single wave of departures.', 1,
  ],
  lhomi: [
    'Upper Arun', 'Kathmandu', [87.42, 27.71], [85.32, 27.71],
    'Changing residence',
    'The foundation names Chepuwa and Hatiya among the northern settlements and discusses departures alongside the growing importance of Kathmandu. The two areas appear together in its account of migration, although a census address in Kathmandu gives no earlier home village.', 1,
  ],
  tharu: [
    'Hill regions', 'Tarai', [82.79, 28.45], [82.61, 27.95],
    'Inward migration and displacement',
    'The arrow follows newcomers from the hills. The foundation describes how settlement in the Tarai after malaria control displaced many Tharu families from their land. The markers illustrate a regional change and identify no particular village or destination for those displaced.', 1,
  ],

  // Trade and travel. Arrows show one direction of exchange.
  byansi: [
    'Byas valley', 'Taklakot', [80.79, 30.02], [81.17, 30.29],
    'Cross-border market',
    'The foundation identifies Taklakot in Tibet as a principal trading centre for Byansi people. It names several settlements on the Darchula side of the Byas valley. Trade was one part of a livelihood that also included keeping livestock and farming.', 1,
  ],
  dolpo: [
    'Upper Dolpo', 'Nepal’s plains', [83.08, 29.24], [83.03, 27.61],
    'Seasonal trade',
    'The foundation describes traders heading to Tibet in one season and to the plains of Nepal and India in another. The southern marker shows the direction of travel from the headwaters of the Bheri. The account names no single market on the plains.', 1,
  ],
  thakali: [
    'Kora La', 'Kali Gandaki valley', [83.98, 29.3], [83.63, 28.65],
    'Salt trade',
    'Salt from Tibet crossed Kora La on the way south through the Kali Gandaki corridor. The district account describes the border closure in the 1960s and later opportunities to trade at periodic fairs. The markers follow the movement of goods.', 2,
  ],
  lhopa: [
    'Kali Gandaki valley', 'Lo Manthang', [83.69, 28.73], [83.96, 29.18],
    'Trade through the walled town',
    'Nepal’s Department of Archaeology places Lo Manthang on the trading route along the Kali Gandaki. The map follows the approach from the south. The town was a stop on a longer journey, so records of traders passing through tell us little about when Lhopa families settled here.', 2,
  ],
  'larke-nubri': [
    'Tibet', 'Upper Budhi Gandaki', [84.76, 29.05], [84.71, 28.58],
    'Salt and wool',
    'The foundation describes salt and wool coming from Tibet in exchange for food and medicinal herbs from Nepal. It names Sama, Lho, Prok and Bihi in its account of the northern Gorkha settlements. No single pass is specified.', 1,
  ],
  'chumba-and-nubri': [
    'Tsum valley', 'Tibet', [85.09, 28.5], [85.34, 28.93],
    'Trade in the Siyar valley',
    'The foundation describes trade across the Tibetan border as a long-standing occupation of Siyar or Chumba households along the Siyar Khola. This connection concerns the Tsum side of the combined census category. It gives no date for the first settlements.', 1,
  ],
  thudam: [
    'Thudam', 'Tibet', [87.55, 27.77], [87.57, 28.22],
    'Trade in farm produce',
    'The foundation describes Thudam households cultivating fields in northern Sankhuwasabha and taking agricultural produce to trade in Tibet. The northern marker indicates the other side of the frontier. The account leaves the market unnamed.', 1,
  ],
  topkegola: [
    'Chainpur', 'Tibetan side', [87.32, 27.29], [87.62, 28.19],
    'Trading connections',
    'The foundation places the Topkegola trading centre between Chainpur in Sankhuwasabha and a place it calls Sar in Tibet. The marker north of the frontier indicates a direction only. The account places the community at the head of the Mewa Khola, west of Olangchung Gola.', 1,
  ],
  bhote: [
    'Upper Tamor', 'Mewa–Tamor junction', [87.78, 27.67], [87.64, 27.36],
    'Salt carriers · November 1848',
    'On his way up the Tamor, Joseph Dalton Hooker met families carrying salt down to the market he called Mywa Guola. His broad labels for frontier residents make it impossible to assign those travellers to a particular present-day census community.', 2,
  ],
}
