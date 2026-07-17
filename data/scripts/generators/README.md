The `generators` folder contains scripts that build the final tables loaded into the database.

Run generators from the `scripts` directory as modules so Python can resolve sibling packages like `helpers` and `loaders`:

```bash
python -m generators.departments.generator
```
