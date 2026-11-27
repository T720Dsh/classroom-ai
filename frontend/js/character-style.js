// Original school-life silhouettes, not references to specific copyrighted characters.
const profiles = {
  li_ming: {hair:0x47394c, iris:0x426b8d, fringe:3, ponytail:false},
  zhang_xue: {hair:0x323d58, iris:0x4b7182, fringe:5, ponytail:true},
  chen_hao: {hair:0x694b36, iris:0x785a32, fringe:4, ponytail:false},
};
export function characterStyle(id) {
  return {...(profiles[id] || {hair:0x433b48,iris:0x426b8d,fringe:3,ponytail:false})};
}
