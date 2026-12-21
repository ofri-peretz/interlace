// Start-up probe for the run category: type annotations that each runtime must strip.
interface Greeting {
  to: string;
}
const greet = (g: Greeting): string => `hello, ${g.to}`;
console.log(greet({ to: 'world' }));
