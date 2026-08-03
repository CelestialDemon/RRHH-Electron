import { onClickDepartmentCard, onClickPositionRequirementsCard } from "./card_callbacks.js";

const rawDepartmentPages = {
  hr: {
    name: "HR",
    subtitleDepartmentName: "HR",
    positions: [
      {
        title: "CSR Manager",
        features: [
          "CSR strategy design and sustainability project management",
          "Knowledge of legal regulations and international CSR standards",
          "KPI measurement and reporting",
          "English B2"
        ]
      },
      {
        title: "HR Generalist",
        features: [
          "Personnel administration (contracts, payroll, absences)",
          "Employee lifecycle and labor relations management",
          "Regulatory compliance with labor laws",
          "English B2"
        ]
      },
      {
        title: "Health and Safety Coordinator",
        features: [
          "Coordination of occupational risk prevention systems",
          "Investigation of workplace accidents and corrective measures",
          "Management of Health and Safety Committees",
          "English B2"
        ]
      },
      {
        title: "HRBP",
        features: [
          "Strategic advisory and business alignment",
          "Advanced knowledge of labor law and HR processes",
          "Talent management and HR data analysis",
          "English C1"
        ]
      }
    ]
  },
  maintenance: {
    name: "Maintenance",
    subtitleDepartmentName: "Maintenance",
    positions: [
      {
        title: "Automation and Robotics Technician",
        features: [
          "PLC, HMI, and industrial robot programming",
          "Diagnosis and resolution of control system malfunctions",
          "Interpretation of electrical schematics and automation diagrams",
          "English B2"
        ]
      },
      {
        title: "Electromechanical Technician",
        features: [
          "Preventive and corrective maintenance on diverse systems",
          "Diagnosis of mechanical, electrical, and hydraulic faults",
          "Interpretation of electrical and mechanical drawings",
          "Knowledge of industrial automation and PLC"
        ]
      },
      {
        title: "Maintenance Engineer",
        features: [
          "Optimization of equipment reliability and availability",
          "Failure analysis and technical improvement leadership",
          "Proficiency with CMMS systems",
          "Knowledge of PLCs, robotics, and hydraulics"
        ]
      },
      {
        title: "Maintenance Manager",
        features: [
          "Strategic planning of preventive and corrective maintenance",
          "Leadership and management of technical teams",
          "Knowledge of TPM and CBM management systems",
          "English B2"
        ]
      },
      {
        title: "Tooling Manager",
        features: [
          "Leadership of die-making staff and maintenance planning",
          "Proficiency in CAD/CAM and precision machinery",
          "Dimensional and tolerance control",
          "English B2"
        ]
      },
      {
        title: "Tooling Technician",
        features: [
          "Maintenance and repair of tools, molds, and dies",
          "Dimensional and tolerance control",
          "Ability to read blueprints and use CAD",
          "Precision and attention to detail"
        ]
      }
    ]
  },
  operations: {
    name: "Operations",
    subtitleDepartmentName: "Operations",
    positions: [
      {
        title: "Operations Manager",
        features: [
          "Coordination across production, logistics, maintenance, and tooling",
          "Knowledge of Lean Manufacturing and cost control",
          "KPI monitoring and reporting",
          "English C1"
        ]
      },
      {
        title: "Plant Engineer",
        features: [
          "Design and development of production processes",
          "Implementation of new production lines or equipment",
          "Quick decision-making in production incidents",
          "English B2"
        ]
      },
      {
        title: "Plant Manager",
        features: [
          "Strategic and operational leadership",
          "Investment, financing, and budget decision-making",
          "Risk management and KPI monitoring",
          "English C1 and advanced negotiation skills"
        ]
      }
    ]
  },
  plantEngineering: {
    name: "Plant Engineering",
    subtitleDepartmentName: "Plant Engineering",
    positions: [
      {
        title: "Industrial AI & Coding Specialist",
        features: [
          "Development of algorithms and programming solutions",
          "Design and deployment of data analytics models",
          "Proficiency in cloud environments (Azure, AWS)",
          "English B2"
        ]
      },
      {
        title: "Methods Engineer",
        features: [
          "Time studies and work measurement (MTM, MOST)",
          "Optimization of layouts and production flows",
          "Process capacity and productivity analysis",
          "English B2"
        ]
      },
      {
        title: "Process Engineer",
        features: [
          "Analysis and optimization of production processes",
          "Process risk analysis (PFMEA, Reverse FMEA)",
          "Monitoring of performance indicators (OEE, TEEP)",
          "Layout and material flow optimization"
        ]
      },
      {
        title: "Robotics-Vision Engineer",
        features: [
          "Development of automation and machine vision solutions",
          "Industrial robotics programming and optimization",
          "Commissioning of automated production lines",
          "English B2"
        ]
      }
    ]
  },
  production: {
    name: "Production",
    subtitleDepartmentName: "Production",
    positions: [
      {
        title: "Assembly Operator",
        features: [
          "Use of manual, pneumatic, and electric assembly tools",
          "Manual dexterity and coordination",
          "Knowledge of quality and safety standards",
          "Teamwork and quality orientation"
        ]
      },
      {
        title: "Press Operator",
        features: [
          "Setup and operation of mechanical and hydraulic presses",
          "Adjustment of tooling, dies, and molds",
          "Basic interpretation of drawings and tolerances",
          "Quality control and safety standards compliance"
        ]
      },
      {
        title: "Production Manager",
        features: [
          "Daily/weekly production planning and organization",
          "Leadership and team management",
          "Knowledge of automotive production and Lean Manufacturing",
          "English B2"
        ]
      },
      {
        title: "Shift Leader",
        features: [
          "Coordination and supervision of shift production activities",
          "Resolution of operational issues (people, process, machines)",
          "People management and task assignment",
          "English B1"
        ]
      },
      {
        title: "Team Leader",
        features: [
          "Daily supervision of production tasks",
          "Knowledge of quality control and production planning",
          "Team management in high-pressure environments",
          "Knowledge of ERP and management systems"
        ]
      }
    ]
  },
  projectEngineering: {
    name: "Project Engineering",
    subtitleDepartmentName: "Project Engineering",
    positions: [
      {
        title: "Industrialization & Process Engineer",
        features: [
          "Industrialization of new products and processes",
          "Manufacturing technology optimization and risk analysis",
          "Interpretation of drawings and technical documentation",
          "English B2"
        ]
      },
      {
        title: "Product Engineering Leader",
        features: [
          "Concurrent product and process engineering",
          "Functional analysis and product FMEA",
          "Technical contact for customers",
          "English B2"
        ]
      },
      {
        title: "Project Manager",
        features: [
          "Operational management of industrial projects",
          "Use of PPM (Orchestra) and PLM software",
          "Risk identification and corrective action planning",
          "English C1 and leadership skills"
        ]
      },
      {
        title: "Project Quality Coordinator",
        features: [
          "Management of project quality performance",
          "Knowledge of project methodologies (APQP, PPAP, FMEA)",
          "Representation of project teams before clients",
          "Technical leadership and English B2"
        ]
      },
      {
        title: "Purchase Project Leader",
        features: [
          "Supplier selection and review process management",
          "Cost management and budget control",
          "Managing pre-production meetings for secure SOP",
          "English B2"
        ]
      }
    ]
  },
  purchasing: {
    name: "Purchasing",
    subtitleDepartmentName: "Purchasing",
    positions: [
      {
        title: "Purchasing Manager",
        features: [
          "Implementation of purchasing strategies",
          "Supplier and contract management",
          "Negotiation skills and KPI monitoring",
          "English C1"
        ]
      },
      {
        title: "Purchasing Officer",
        features: [
          "Management and processing of purchase orders",
          "Quote request and analysis",
          "Tracking delivery deadlines",
          "English B2"
        ]
      }
    ]
  },
  quality: {
    name: "Quality",
    subtitleDepartmentName: "Quality",
    positions: [
      {
        title: "Customer Quality Technician",
        features: [
          "Management of customer complaints (8D reports)",
          "Knowledge of Core Tools (APQP, PPAP, FMEA, SPC, MSA)",
          "Communication and negotiation skills",
          "English B1"
        ]
      },
      {
        title: "Environmental Technician",
        features: [
          "Monitoring environmental regulations and waste control",
          "Identifying environmental risks and impacts",
          "Experience with integrated management systems (ISO 14001)",
          "English B1"
        ]
      },
      {
        title: "Metrology Technician",
        features: [
          "Calibration and verification of measuring instruments",
          "Interpretation of drawings and geometric tolerances",
          "Proficiency in 3D modeling and statistical software",
          "Problem-solving tools (8D)"
        ]
      },
      {
        title: "Project Quality Engineer",
        features: [
          "Application of quality tools (APQP, PPAP, FMEA, SPC, MSA)",
          "Coordination of industrial validations and audits",
          "Management of quality documentation",
          "Reading drawings and customer interaction"
        ]
      },
      {
        title: "Quality & HSE Manager",
        features: [
          "Leadership of Quality and HSE management systems",
          "Supervision of internal, external, and customer audits",
          "Knowledge of ISO/IATF standards (9001, 14001, 16949, 45001)",
          "English C1"
        ]
      },
      {
        title: "Supplier Quality Technician",
        features: [
          "Evaluation and monitoring of supplier performance",
          "Incident resolution using 8D method",
          "Knowledge of basic automotive tools (APQP, PPAP, FMEA)",
          "English B2"
        ]
      },
      {
        title: "Systems Quality Technician",
        features: [
          "Quality management system documentation maintenance",
          "Planning and conducting internal/external audits",
          "Knowledge of ISO 9001 and IATF 16949",
          "English B2"
        ]
      },
      {
        title: "Workshop Quality Coordinator",
        features: [
          "Coordination of shop floor quality activities",
          "Knowledge of automotive quality tools (APQP, PPAP, FMEA)",
          "Product/process validation and project launch experience",
          "English B1"
        ]
      },
      {
        title: "Workshop Quality Technician",
        features: [
          "Product/process control and workstation audits (LPA)",
          "Problem-solving methodologies (8D, 5 Whys)",
          "Ability to read blueprints and use measuring equipment",
          "English B1"
        ]
      }
    ]
  }
};

function addDefaultCardCallbacks(departmentPages) {
  return Object.fromEntries(Object.entries(departmentPages).map(([departmentKey, department]) => {
    const departmentName = department.name;

    return [
      departmentKey,
      {
        ...department,
        callback: department.callback ?? onClickDepartmentCard,
        callbackArgs: department.callbackArgs ?? [{
          departmentKey,
          departmentName
        }],
        positions: department.positions.map((position) => ({
          ...position,
          callback: position.callback ?? onClickPositionRequirementsCard,
          callbackArgs: position.callbackArgs ?? [{
            departmentKey,
            departmentName,
            positionTitle: position.title
          }]
        }))
      }
    ];
  }));
}

export const departmentPages = addDefaultCardCallbacks(rawDepartmentPages);
