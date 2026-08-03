// pokeFetch.js
import aq from "../../src/lib/aq.js";
import * as db from '../../main/ipcHandlers/DatabaseHandler.js' 

async function fetchPokemon(limit = 20, offset = 0) {
  const url = `https://pokeapi.co/api/v2/pokemon?limit=${limit}&offset=${offset}`;
  const res = await fetch(url);
  const page = await res.json();

  const details = await Promise.all(
    page.results.map(p => fetch(p.url).then(r => r.json()))
  );

  return aq.from(details);
}


export { fetchPokemon };
