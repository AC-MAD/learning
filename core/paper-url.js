/** The private paper checker (a Claude page of the owner, slug 76abddb3-1839-4e0e-ad5c-284e83b23c4f). Empty = the site hides every link to it. */
export const PAPER = 'https://claude.ai/artifact/FewCv5BcBA6bQKySXiuL9c';
export const examLink = (subject, id) => `${PAPER}#k-${subject}-${id}`;
export const paperLink = (subject, t) => `${PAPER}#${subject}-${t.type}-${t.seed}`;
