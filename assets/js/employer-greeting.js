// Fills the one empty greeting line near the top of a page. Everyone else never sees it.
import { greeting, showGreeting } from './employer-visit.js';

for (const node of document.querySelectorAll('[data-greeting]')) {
  const id = node.dataset.greeting, note = greeting(id);
  // Contact is a conversation, so a hello is enough there. Other pages need something to point at.
  showGreeting(node, note?.line || id === 'contact' ? note : null);
}
