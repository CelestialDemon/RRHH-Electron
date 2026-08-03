export function onClickDepartmentCard(e, departmentContext = {}) {
  if (typeof e?.preventDefault === "function") e.preventDefault();

  const {
    departmentKey = "",
    departmentName = ""
  } = departmentContext || {};

  console.log("Department card selected:", {
    departmentKey,
    departmentName
  });

  return {
    ok: true,
    data: {
      departmentKey,
      departmentName
    }
  };
}

export function onClickPositionRequirementsCard(e, positionContext = {}) {
  if (typeof e?.preventDefault === "function") e.preventDefault();

  const {
    departmentKey = "",
    departmentName = "",
    positionTitle = ""
  } = positionContext || {};

  console.log("Position requirements card selected:", {
    departmentKey,
    departmentName,
    positionTitle
  });

  return {
    ok: true,
    data: {
      departmentKey,
      departmentName,
      positionTitle
    }
  };
}
