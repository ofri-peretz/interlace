const add = (text) => {
  cy.get('[aria-label="New task"]').type(text);
  cy.contains('button', 'Add').click();
};
beforeEach(() => cy.visit('/'));

it('shows the heading', () => cy.get('h1').should('have.text', 'Tasks'));
if (!Cypress.expose('ONE')) {
  it('starts empty', () => cy.get('#count').should('have.text', '0 open'));
  it('adds a task', () => {
    add('Milk');
    cy.get('li').should('contain.text', 'Milk');
  });
  it('refuses an empty task', () => {
    cy.contains('button', 'Add').click();
    cy.get('[role=alert]').should('have.text', 'Type a task first');
  });
  it('completes a task', () => {
    add('Milk');
    cy.get('li input').check();
    cy.get('#count').should('have.text', '0 open');
  });
  it('hides completed tasks', () => {
    add('Milk');
    add('Bread');
    cy.get('li input').first().check();
    cy.get('#open').click();
    cy.get('li').should('have.length', 1);
  });
  it('removes a task', () => {
    add('Milk');
    cy.contains('button', 'Remove').click();
    cy.get('li').should('have.length', 0);
  });
  it('keeps tasks after a reload', () => {
    add('Milk');
    cy.reload();
    cy.get('li').should('contain.text', 'Milk');
  });
  it('waits for a delayed load', () => {
    cy.get('#load').click();
    cy.get('li').should('contain.text', 'Sample');
  });
  it('clears everything from the dialog', () => {
    add('Milk');
    cy.get('#clear').click();
    cy.get('#yes').click();
    cy.get('li').should('have.length', 0);
  });
}
if (Cypress.expose('PLANT'))
  it('planted failure', () => cy.get('h1', { timeout: 500 }).should('have.text', 'Wrong'));
