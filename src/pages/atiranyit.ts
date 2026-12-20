/**
 * 404.html (terv D2, KH2): ismeretlen vagy torzított cím → főoldal. A
 * `location.replace` nem ír előzményt; a cél állandó, a címből semmit nem olvasunk.
 */
location.replace(import.meta.env.BASE_URL);
