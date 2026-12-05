declare module '@pet/draws' {
  const draws: Readonly<Record<string, import('../render').DrawFn>>;
  export default draws;
}
