import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

import loaders.employeeCategories as employeeCategories
import loaders.departments as departments 
import loaders.employees as employees
import loaders.plants as plants
import loaders.positions as positions
import loaders.skills as skills
import loaders.skillGroups as skillGroups
import loaders.employeePositions as employeePositions
import loaders.departmentSkills as departmentSkills
import loaders.positionRequirements as positionRequirements
import loaders.scores as scores
import loaders.hierarchy as hierarchy
import loaders.actualscores as actualscores 

# orchestrates the call of all the rest of the loading scripts

def main(): 
    print('Starting the loading process...')
    print('Loading plants...')
    plants.main()
    print('Finished loading plants')
    print('Loading employee categories...')
    employeeCategories.main()
    print('Finished loading employee categories')
    print('Loading departments...')
    departments.main()
    print('Finished loading departments')
    print('Loading employees...')
    employees.main()
    print('Finished loading employees')
    print('Loading positions...')
    positions.main()
    print('Finished loading positions')
    print('Loading skill groups...')
    skillGroups.main()
    print('Finished loading skill groups')
    print('Loading skills...')
    skills.main()
    print('Finished loading skills')
    print('Loading employee positions...')
    employeePositions.main()
    print('Finished loading employee positions')
    print('Loading department skills...')
    departmentSkills.main()
    print('Finished loading department skills')
    print('Loading position requirements...')
    positionRequirements.main()
    print('Finished loading position requirements')
    print('Loading scores...')
    scores.main()
    print('Finished loading scores')
    print('Loading hierarchy...')
    hierarchy.main()
    print('Finished loading hierarchy')
    print('Loading actual scores...')
    actualscores.main()
    print('Finished loading actual scores')

    return

if __name__ == "__main__":
    main()