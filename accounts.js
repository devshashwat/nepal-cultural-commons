import { moreRoutes } from "./journeys-extra.js?v=1"

// Diagram endpoints identify broad regions in the cited accounts. No interpolation
// claims to locate stops on a trail, or to identify a single homeland.
export const routes={
  ...moreRoutes,
  'khas-arya':['Across the border','Udayapur',[86.45,26.38],[86.55,26.95],'Royal order · July 1826','A notice invited families from several named groups to return and farm in Udayapur. It records an invitation. Whether specific families made the trip is unknown.',2],
  gurung:['Mustang','Middle hills',[83.86,28.98],[84.22,28.27],'Oral history','A tradition describes a move from the high country around Mustang towards the hills between the Kali Gandaki and Trishuli. The timing remains open.',1],
  sherpa:['Eastern Tibet','Khumbu',[89.1,29.15],[86.72,27.81],'Clan accounts','Stories recall movement from eastern Tibet over several generations. The line indicates a direction from beyond this map. The route and date vary by family.',1],
  bahun:['Western hills','Gorkha',[82.75,28.48],[84.63,28.01],'Historical account','Acharya describes Brahman families moving from the west to Gorkha. The starting point here indicates a direction only.',5],
  chhetri:['Western hills','Gorkha',[82.75,28.48],[84.63,28.01],'Historical account','Acharya connects some early Chhetri settlement around Gorkha with migration from the west. No single departure village is known.',1],
  hyolmo:['Kyirong','Helambu',[85.29,28.4],[85.52,28.02],'Language history','Over several generations Yolmo speakers settled in Helambu. Some families went on to Lamjung, where the language took a distinct local form.',2],
  kisan:['Bihar','Eastern Tarai',[86.87,26.09],[87.91,26.63],'Settlement account','A national foundation account traces journeys from Bihar to the eastern Tarai. It does not identify a single departure or arrival village.',2],
  karmarong:['Ngari','Mugu Karan',[81.46,30.72],[82.34,29.64],'Regional tradition','The foundation describes a journey from western Tibet in an account shared by several communities in Mugu Karan.',3],
  tangbe:['Manang','Tangbe',[84.02,28.68],[83.82,28.88],'Settlement tradition','One account describes movement from Bhurje in Manang to Tangbe in Mustang. Only the general areas are marked.',1],
}
