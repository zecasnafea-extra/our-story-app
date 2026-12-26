// The app has exactly two people. One place decides who is who.
export const people = (user) => {
  const zeyad = !!user?.email?.toLowerCase().includes('zeyad');
  return {
    isZeyad: zeyad,
    me: zeyad ? 'Zeyad' : 'Rania',
    partner: zeyad ? 'Rania' : 'Zeyad',
  };
};
