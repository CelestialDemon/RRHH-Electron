import pandas as pd 
import employeeCategories
import departments 
import employees
import plants
import positions
import skills
import skillGroups
import employeePositions

# orchestrates the call of all the rest of the loading scripts

def main(): 
    plants.main()
    employeeCategories.main()
    departments.main()
    employees.main()
    positions.main()
    skillGroups.main()
    skills.main()
    employeePositions.main()

    return

if __name__ == "__main__":
    main()