* Everything related to the preload, has to be CommonJS. 

* package-json sets the type of JS that is going to be used in the main.js

* In the preload.cjs we cannot use ESM modules because it won't work, we should use this require staff.