import {
  onClickCardUploadButton,
  onClickCardViewButton,
  onClickDepartmentCard,
  onClickPositionRequirementsCard,
} from "./card_callbacks.js";

export const departmentData = {
  SharePointDriveInfo: {
    siteURL: "https://deftagroup.sharepoint.com/sites/Test",
    driveName: "RRHH Positions",
  },
  departments: {
  finance: {
    name: "Finance",
    subtitleDepartmentName: "Finance",
    description: "This card provides access to all the positions existing in the Finance department.",
    icon: "../../components/images/sprite.svg#finance_dept",
    targetURL: "../../pages/menuDepartmentsFinance/index.html",
    positions: [
      {
        title: "Accounts Payable Accountant",
        features: [
          "Invoice processing and reconciliations",
          "Proficiency in ERP systems (SAP, Oracle)",
          "Attention to detail and organizational skills",
          "English"
        ],
        sharepointFilepath: "Finance/Accounts Payable Accountant.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      },
      {
        title: "Accounts Receivable Accountant",
        features: [
          "Invoice and collection tracking",
          "Credit Control and Risk Management",
          "Proficiency in ERP systems (SAP, Oracle)",
          "English"
        ],
        sharepointFilepath: "Finance/Accounts Receivable Accountant.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      },
      {
        title: "FP&A Analyst",
        features: [
          "Management Control and Financial Reporting",
          "Cost, Variance, and Result Analysis",
          "Proficiency in BI and ERP Tools",
          "Strong Analytical Skills and Strategic Vision"
        ],
        sharepointFilepath: "Finance/FP&A Analyst.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      },
      {
        title: "General Ledger Accountant",
        features: [
          "General ledger accounting and reconciliations",
          "Month-end and year-end closing",
          "Financial reporting and statutory compliance",
          "Proficiency in ERP systems"
        ],
        sharepointFilepath: "Finance/General Ledger Accountant.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      },
      {
        title: "Head of Finance and Administration",
        features: [
          "Strategic financial leadership and business partnering",
          "Corporate taxation and management control expertise",
          "Budget, reporting, and cash flow management",
          "English"
        ],
        sharepointFilepath: "Finance/Head of Finance and Administration.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      }
    ]
  },
  hr: {
    name: "HR",
    subtitleDepartmentName: "HR",
    description: "This card provides access to all the positions existing in the HR department.",
    icon: "../../components/images/sprite.svg#HR_dept",
    targetURL: "../../pages/menuDepartmentsHR/index.html",
    positions: [
      {
        title: "CSR Manager",
        features: [
          "CSR strategy design and sustainability project management",
          "Knowledge of legal regulations and international CSR standards",
          "KPI measurement and reporting",
          "English B2"
        ],
        sharepointFilepath: "HR/CSR Manager.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      },
      {
        title: "HR Generalist",
        features: [
          "Personnel administration (contracts, payroll, absences)",
          "Employee lifecycle and labor relations management",
          "Regulatory compliance with labor laws",
          "English B2"
        ],
        sharepointFilepath: "HR/HR Generalist.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      },
      {
        title: "Health and Safety Coordinator",
        features: [
          "Coordination of occupational risk prevention systems",
          "Investigation of workplace accidents and corrective measures",
          "Management of Health and Safety Committees",
          "English B2"
        ],
        sharepointFilepath: "HR/Health and Safety Coordinator.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      },
      {
        title: "HRBP",
        features: [
          "Strategic advisory and business alignment",
          "Advanced knowledge of labor law and HR processes",
          "Talent management and HR data analysis",
          "English C1"
        ],
        sharepointFilepath: "HR/HRBP.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      }
    ]
  },
  maintenance: {
    name: "Maintenance",
    subtitleDepartmentName: "Maintenance",
    description: "This card provides access to all the positions existing in the Maintenance department.",
    icon: "../../components/images/sprite.svg#maintenance_dept",
    targetURL: "../../pages/menuDepartmentsMaintenance/index.html",
    positions: [
      {
        title: "Automation and Robotics Technician",
        features: [
          "PLC, HMI, and industrial robot programming",
          "Diagnosis and resolution of control system malfunctions",
          "Interpretation of electrical schematics and automation diagrams",
          "English B2"
        ],
        sharepointFilepath: "Maintenance/Automation and Robotics Technician.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      },
      {
        title: "Electromechanical Technician",
        features: [
          "Preventive and corrective maintenance on diverse systems",
          "Diagnosis of mechanical, electrical, and hydraulic faults",
          "Interpretation of electrical and mechanical drawings",
          "Knowledge of industrial automation and PLC"
        ],
        sharepointFilepath: "Maintenance/Electromechanical Technician.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      },
      {
        title: "Maintenance Engineer",
        features: [
          "Optimization of equipment reliability and availability",
          "Failure analysis and technical improvement leadership",
          "Proficiency with CMMS systems",
          "Knowledge of PLCs, robotics, and hydraulics"
        ],
        sharepointFilepath: "Maintenance/Maintenance Engineer.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      },
      {
        title: "Maintenance Manager",
        features: [
          "Strategic planning of preventive and corrective maintenance",
          "Leadership and management of technical teams",
          "Knowledge of TPM and CBM management systems",
          "English B2"
        ],
        sharepointFilepath: "Maintenance/Maintenance Manager.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      },
      {
        title: "Tooling Manager",
        features: [
          "Leadership of die-making staff and maintenance planning",
          "Proficiency in CAD/CAM and precision machinery",
          "Dimensional and tolerance control",
          "English B2"
        ],
        sharepointFilepath: "Tooling/Tooling Manager.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      },
      {
        title: "Tooling Technician",
        features: [
          "Maintenance and repair of tools, molds, and dies",
          "Dimensional and tolerance control",
          "Ability to read blueprints and use CAD",
          "Precision and attention to detail"
        ],
        sharepointFilepath: "Tooling/Tooling Technician.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      }
    ]
  },
  operations: {
    name: "Operations",
    subtitleDepartmentName: "Operations",
    description: "This card provides access to all the positions existing in the Operations department.",
    icon: "../../components/images/sprite.svg#operations_dept",
    targetURL: "../../pages/menuDepartmentsOperations/index.html",
    positions: [
      {
        title: "Operations Manager",
        features: [
          "Coordination across production, logistics, maintenance, and tooling",
          "Knowledge of Lean Manufacturing and cost control",
          "KPI monitoring and reporting",
          "English C1"
        ],
        sharepointFilepath: "Operations/Operations Manager.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      },
      {
        title: "Plant Engineer",
        features: [
          "Design and development of production processes",
          "Implementation of new production lines or equipment",
          "Quick decision-making in production incidents",
          "English B2"
        ],
        sharepointFilepath: "Operations/Plant Engineer.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      },
      {
        title: "Plant Manager",
        features: [
          "Strategic and operational leadership",
          "Investment, financing, and budget decision-making",
          "Risk management and KPI monitoring",
          "English C1 and advanced negotiation skills"
        ],
        sharepointFilepath: "Operations/Plant Manager.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      }
    ]
  },
  plantEngineering: {
    name: "Plant Engineering",
    subtitleDepartmentName: "Plant Engineering",
    description: "This card provides access to all the positions existing in the Plant Engineering department.",
    icon: "../../components/images/sprite.svg#plant_engineering_dept",
    targetURL: "../../pages/menuDepartmentsPlantEngineering/index.html",
    positions: [
      {
        title: "Industrial AI & Coding Specialist",
        features: [
          "Development of algorithms and programming solutions",
          "Design and deployment of data analytics models",
          "Proficiency in cloud environments (Azure, AWS)",
          "English B2"
        ],
        sharepointFilepath: "Plant Engineering/Industrial AI & Coding Specialist.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      },
      {
        title: "Methods Engineer",
        features: [
          "Time studies and work measurement (MTM, MOST)",
          "Optimization of layouts and production flows",
          "Process capacity and productivity analysis",
          "English B2"
        ],
        sharepointFilepath: "Plant Engineering/Methods Engineer.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      },
      {
        title: "Process Engineer",
        features: [
          "Analysis and optimization of production processes",
          "Process risk analysis (PFMEA, Reverse FMEA)",
          "Monitoring of performance indicators (OEE, TEEP)",
          "Layout and material flow optimization"
        ],
        sharepointFilepath: "Plant Engineering/Process Engineer.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      },
      {
        title: "Robotics & Vision Engineer",
        features: [
          "Development of automation and machine vision solutions",
          "Industrial robotics programming and optimization",
          "Commissioning of automated production lines",
          "English B2"
        ],
        sharepointFilepath: "Plant Engineering/Robotics-Vision Engineer.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      }
    ]
  },
  production: {
    name: "Production",
    subtitleDepartmentName: "Production",
    description: "This card provides access to all the positions existing in the Production department.",
    icon: "../../components/images/sprite.svg#production_dept",
    targetURL: "../../pages/menuDepartmentsProduction/index.html",
    positions: [
      {
        title: "Assembly Operator",
        features: [
          "Use of manual, pneumatic, and electric assembly tools",
          "Manual dexterity and coordination",
          "Knowledge of quality and safety standards",
          "Teamwork and quality orientation"
        ],
        sharepointFilepath: "Production/Assembly Operator.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      },
      {
        title: "Press Operator",
        features: [
          "Setup and operation of mechanical and hydraulic presses",
          "Adjustment of tooling, dies, and molds",
          "Basic interpretation of drawings and tolerances",
          "Quality control and safety standards compliance"
        ],
        sharepointFilepath: "Production/Press Operator.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      },
      {
        title: "Production Manager",
        features: [
          "Daily/weekly production planning and organization",
          "Leadership and team management",
          "Knowledge of automotive production and Lean Manufacturing",
          "English B2"
        ],
        sharepointFilepath: "Production/Production Manager.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      },
      {
        title: "Shift Leader",
        features: [
          "Coordination and supervision of shift production activities",
          "Resolution of operational issues (people, process, machines)",
          "People management and task assignment",
          "English B1"
        ],
        sharepointFilepath: "Production/Shift Leader.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      },
      {
        title: "Team Leader",
        features: [
          "Daily supervision of production tasks",
          "Knowledge of quality control and production planning",
          "Team management in high-pressure environments",
          "Knowledge of ERP and management systems"
        ],
        sharepointFilepath: "Production/Team Leader.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      }
    ]
  },
  projectEngineering: {
    name: "Project Engineering",
    subtitleDepartmentName: "Project Engineering",
    description: "This card provides access to all the positions existing in the Project Engineering department.",
    icon: "../../components/images/sprite.svg#project_engineering_dept",
    targetURL: "../../pages/menuDepartmentsProjectEngineering/index.html",
    positions: [
      {
        title: "Industrialization & Process Engineer",
        features: [
          "Industrialization of new products and processes",
          "Manufacturing technology optimization and risk analysis",
          "Interpretation of drawings and technical documentation",
          "English B2"
        ],
        sharepointFilepath: "Project Engineering/Industrialization & Process Engineer.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      },
      {
        title: "Product Engineering Leader",
        features: [
          "Concurrent product and process engineering",
          "Functional analysis and product FMEA",
          "Technical contact for customers",
          "English B2"
        ],
        sharepointFilepath: "Project Engineering/Product Engineering Leader.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      },
      {
        title: "Project Manager",
        features: [
          "Operational management of industrial projects",
          "Use of PPM (Orchestra) and PLM software",
          "Risk identification and corrective action planning",
          "English C1 and leadership skills"
        ],
        sharepointFilepath: "Project Engineering/Project Manager.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      },
      {
        title: "Project Quality Coordinator",
        features: [
          "Management of project quality performance",
          "Knowledge of project methodologies (APQP, PPAP, FMEA)",
          "Representation of project teams before clients",
          "Technical leadership and English B2"
        ],
        sharepointFilepath: "Project Engineering/Project Quality Coordinator.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      },
      {
        title: "Purchase Project Leader",
        features: [
          "Supplier selection and review process management",
          "Cost management and budget control",
          "Managing pre-production meetings for secure SOP",
          "English B2"
        ],
        sharepointFilepath: "Project Engineering/Purchase Project Leader.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      }
    ]
  },
  purchasing: {
    name: "Purchasing",
    subtitleDepartmentName: "Purchasing",
    description: "This card provides access to all the positions existing in the Purchasing department.",
    icon: "../../components/images/sprite.svg#purchasing_dept",
    targetURL: "../../pages/menuDepartmentsPurchasing/index.html",
    positions: [
      {
        title: "Purchasing Manager",
        features: [
          "Implementation of purchasing strategies",
          "Supplier and contract management",
          "Negotiation skills and KPI monitoring",
          "English C1"
        ],
        sharepointFilepath: "Purchasing/Purchasing Manager.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      },
      {
        title: "Purchasing Officer",
        features: [
          "Management and processing of purchase orders",
          "Quote request and analysis",
          "Tracking delivery deadlines",
          "English B2"
        ],
        sharepointFilepath: "Purchasing/Purchasing Officer.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      }
    ]
  },
  quality: {
    name: "Quality",
    subtitleDepartmentName: "Quality",
    description: "This card provides access to all the positions existing in the Quality department.",
    icon: "../../components/images/sprite.svg#quality_dept",
    targetURL: "../../pages/menuDepartmentsQuality/index.html",
    positions: [
      {
        title: "Customer Quality Technician",
        features: [
          "Management of customer complaints (8D reports)",
          "Knowledge of Core Tools (APQP, PPAP, FMEA, SPC, MSA)",
          "Communication and negotiation skills",
          "English B1"
        ],
        sharepointFilepath: "Quality/Customer Quality Technician.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      },
      {
        title: "Environmental Technician",
        features: [
          "Monitoring environmental regulations and waste control",
          "Identifying environmental risks and impacts",
          "Experience with integrated management systems (ISO 14001)",
          "English B1"
        ],
        sharepointFilepath: "Quality/Environmental Technician.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      },
      {
        title: "Metrology Technician",
        features: [
          "Calibration and verification of measuring instruments",
          "Interpretation of drawings and geometric tolerances",
          "Proficiency in 3D modeling and statistical software",
          "Problem-solving tools (8D)"
        ],
        sharepointFilepath: "Quality/Metrology Technician.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      },
      {
        title: "Project Quality Engineer",
        features: [
          "Application of quality tools (APQP, PPAP, FMEA, SPC, MSA)",
          "Coordination of industrial validations and audits",
          "Management of quality documentation",
          "Reading drawings and customer interaction"
        ],
        sharepointFilepath: "Quality/Project Quality Engineer.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      },
      {
        title: "Quality & HSE Manager",
        features: [
          "Leadership of Quality and HSE management systems",
          "Supervision of internal, external, and customer audits",
          "Knowledge of ISO/IATF standards (9001, 14001, 16949, 45001)",
          "English C1"
        ],
        sharepointFilepath: "Quality/Quality & HSE Manager.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      },
      {
        title: "Supplier Quality Technician",
        features: [
          "Evaluation and monitoring of supplier performance",
          "Incident resolution using 8D method",
          "Knowledge of basic automotive tools (APQP, PPAP, FMEA)",
          "English B2"
        ],
        sharepointFilepath: "Quality/Supplier Quality Technician.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      },
      {
        title: "Systems Quality Technician",
        features: [
          "Quality management system documentation maintenance",
          "Planning and conducting internal/external audits",
          "Knowledge of ISO 9001 and IATF 16949",
          "English B2"
        ],
        sharepointFilepath: "Quality/Systems Quality Technician.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      },
      {
        title: "Workshop Quality Coordinator",
        features: [
          "Coordination of shop floor quality activities",
          "Knowledge of automotive quality tools (APQP, PPAP, FMEA)",
          "Product/process validation and project launch experience",
          "English B1"
        ],
        sharepointFilepath: "Quality/Workshop Quality Coordinator.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      },
      {
        title: "Workshop Quality Technician",
        features: [
          "Product/process control and workstation audits (LPA)",
          "Problem-solving methodologies (8D, 5 Whys)",
          "Ability to read blueprints and use measuring equipment",
          "English B1"
        ],
        sharepointFilepath: "Quality/Workshop Quality Technician.pdf",
        updateButtonEnabled: true,
        viewButtonEnabled: true
      }
    ]
  }
  }
};

function addDefaultCardCallbacks(departments, SharePointDriveInfo) {
  return Object.fromEntries(Object.entries(departments).map(([departmentKey, department]) => {
    const departmentName = department.name;
    const hasSharepointLocation =
      typeof SharePointDriveInfo?.siteURL === "string"
      && SharePointDriveInfo.siteURL.trim().length > 0
      && typeof SharePointDriveInfo?.driveName === "string"
      && SharePointDriveInfo.driveName.trim().length > 0;

    return [
      departmentKey,
      {
        ...department,
        callback: department.callback ?? onClickDepartmentCard,
        callbackArgs: department.callbackArgs ?? [{
          departmentKey,
          departmentName
        }],
        positions: department.positions.map((position) => {
          const positionContext = {
            departmentKey,
            departmentName,
            positionTitle: position.title
          };
          const filepath = position.sharepointFilepath;
          const graphContext = hasSharepointLocation
            ? {
                siteURL: SharePointDriveInfo.siteURL.trim(),
                driveName: SharePointDriveInfo.driveName.trim(),
                filepath,
              }
            : null;
          const buttons = {
            view: {
              enabled: position.viewButtonEnabled === true && Boolean(graphContext),
              callback: onClickCardViewButton,
              callbackArgs: graphContext ? [graphContext] : [],
            },
            update: {
              enabled: position.updateButtonEnabled === true && Boolean(graphContext),
              callback: onClickCardUploadButton,
              callbackArgs: graphContext ? [graphContext] : [],
            },
          };

          return {
            ...position,
            callback: position.callback ?? onClickPositionRequirementsCard,
            callbackArgs: position.callbackArgs ?? [positionContext],
            buttons,
          };
        })
      }
    ];
  }));
}

export const departmentPages = addDefaultCardCallbacks(
  departmentData.departments,
  departmentData.SharePointDriveInfo,
);
