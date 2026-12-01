export const sources = [
  {name: 'MSD Manual · 신생아 호흡곤란증후군', url: 'https://www.msdmanuals.com/professional/pediatrics/respiratory-problems-in-neonates/respiratory-distress-syndrome-in-neonates'},
  {name: 'MSD Manual · 신생아 일과성 빈호흡', url: 'https://www.msdmanuals.com/professional/pediatrics/respiratory-problems-in-neonates/transient-tachypnea-of-the-newborn'},
  {name: 'Gordon · 깊은 늑횡격막각 징후', url: 'https://pubmed.ncbi.nlm.nih.gov/7384513/'},
  {name: 'WHO · 미숙아 및 저체중 출생아 돌봄 권고', url: 'https://www.ncbi.nlm.nih.gov/books/NBK586699/'},
];
export const cases = [
  {
    id: 'preterm', title: '미숙아의 초기 호흡곤란', age: '29주 2일',
    course: '출생 20분 후부터 빈호흡, 함몰, 호기 시 신음',
    film: '저팽창, 양측 미세 과립상 음영, 공기기관지조영',
    inference: '재태연령, 이른 발현, 저팽창을 함께 보면 신생아 호흡곤란증후군(RDS)이 가장 잘 맞습니다.',
    alternatives: '폐렴도 비슷한 미만성 음영을 보일 수 있습니다. 산모의 감염 위험인자와 환아 상태를 함께 봅니다.',
    missing: '산모 발열·양막파수 여부, 산소화 추이, 혈액가스',
    references: [0,3]
  },
  {
    id: 'term', title: '제왕절개 후 만삭아의 빈호흡', age: '39주',
    course: '진통 없는 제왕절개 후 1시간 이내 빈호흡. 경과 중 호전',
    film: '폐 과팽창, 엽간열 액체 음영',
    inference: '폐액 흡수 지연에 따른 신생아 일과성 빈호흡(TTN)이 잘 맞습니다.',
    alternatives: '호전되지 않거나 전신 상태가 나빠지면 감염 등 다른 원인을 다시 고려합니다.',
    missing: '산소 요구량의 시간별 변화, 감염 위험인자',
    references: [1]
  },
  {
    id: 'sudden', title: '양압환기 중 갑작스러운 악화', age: '28주',
    course: '갑작스러운 산소포화도 하락과 좌측 호흡음 감소',
    film: '좌측 늑횡격막각의 깊이와 투과성 증가',
    urgent: true,
    inference: '좌측 흉막강에 공기가 찬 기흉을 의심합니다. 깊은 늑횡격막각은 앙와위 영상에서 기흉의 단서가 될 수 있습니다.',
    alternatives: '기도관 위치 이상이나 폐쇄도 급격한 악화를 일으킬 수 있습니다.',
    missing: '혈압 등 혈역학 상태와 기도관 위치. 사진 한 장으로 긴장성 여부는 확정할 수 없습니다.',
    references: [2]
  },
  {
    id: 'missing', title: '영상이 없는 빈호흡', age: '미기록',
    course: '빈호흡이 기록됨. 발현 시점과 경과 미기록',
    film: '미제공',
    incomplete: true,
    inference: '현재 입력만으로 RDS, TTN, 감염, 기흉의 우선순위를 정하기 어렵습니다.',
    alternatives: '폐 용적과 엽간열 액체 여부, 일측 호흡음 변화 등 실제 관찰값으로 감별을 좁힐 수 있습니다.',
    missing: '재태연령, 발현 시점, 분만 방식, 산소화 경과, 흉부 영상',
    references: [0,1,2]
  }
];

export const decisions = ['계면활성제 부족 가능성','폐액 흡수 지연 가능성','흉막강 공기 가능성','추가 자료 확보가 우선'];
export const cues = ['저팽창과 양측 과립상 음영','엽간열 액체와 호전 경과','편측 호흡음 감소와 급격한 악화','재태연령·영상 정보 누락'];
export const questions = ['먼저 비교할 단서는?', '내가 고른 근거의 약점은?', '추가로 확인할 정보는?'];
export const answers = {preterm:0,term:1,sudden:2,missing:3};
import {additionalSources,extendedCases} from './extended.mjs';
sources.push(...additionalSources);
cases.forEach((c,i)=>Object.assign(c,{topic:['초기 경과','초기 경과','급성 악화','정보 검토'][i],options:decisions,evidence:cues,answer:i,cueAnswer:i}));
cases.push(...extendedCases);
