const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const DEFAULT_SPRITE_PATH = '../../components/images/sprite1.svg';

const TYPE_ICON_IDS = Object.freeze({
    E: 'icon_E',
    P: 'icon_P',
    FC: 'icon_FC',
    PR: 'icon_PR'
});

const FLEXIBILITY_MET_CLASS = 'competence-flexibility--met';
const FLEXIBILITY_UNMET_CLASS = 'competence-flexibility--unmet';


function createSpriteIcon(symbolId, classNames, label, spritePath = DEFAULT_SPRITE_PATH) {
    const svg = document.createElementNS(SVG_NAMESPACE, 'svg');

    const normalizedClassNames = Array.isArray(classNames)
        ? classNames
            .filter(className => typeof className === 'string')
            .flatMap(className => className.trim().split(/\s+/))
            .filter(Boolean)
        : [];

    svg.classList.add('icon', ...new Set(normalizedClassNames));
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', label);
    svg.setAttribute('title', label);

    const use = document.createElementNS(SVG_NAMESPACE, 'use');
    use.setAttribute('href', `${spritePath}#${symbolId}`);
    svg.appendChild(use);

    return svg;
}


/**
 * Formatter for the scores, the value should be from 0-4, and it generates an SVG icon representing the skill level.
 * @param {Tabulator.cell} cell Tabulator cell that we are about to format
 * @returns {HTMLElement} The SVG icon element representing the skill level.
 */
function competenceScoreFormatter(cell) {
    const value = cell.getValue();
    const {Type} = cell.getRow().getData();

    if (Type !== 'P' && Type !== 'E') {
        return value ?? '';
    }

    const score = value == null ? 0 : Number(value);

    if (!Number.isInteger(score) || score < 0 || score > 4) {
        return '';
    }

    const label = score === 0 ? 'Not applicable' : `Skill level ${score}`;
    return createSpriteIcon(`score_${score}`, ['icon--skillScores'], label);
}


/**
 * Render a competence-matrix Type value using its SVG sprite symbol.
 *
 * Only the competence-matrix row types E, P, FC and PR are rendered as icons.
 * The underlying Tabulator cell value is not modified.
 */
function competenceTypeFormatter(cell, formatterParams = {}) {
    const value = cell.getValue();
    if (value == null) return '';

    const type = String(value).trim();
    if (!type) return '';

    const normalizedType = type.toUpperCase();
    const symbolId = TYPE_ICON_IDS[normalizedType];
    if (!symbolId) return type;

    const labels = formatterParams.labels ?? {};
    const label = labels[type]
        ?? labels[normalizedType]
        ?? `Type ${type}`;

    const extraClassNames = Array.isArray(formatterParams.classNames)
        ? formatterParams.classNames
        : [];

    const classNames = [
        'icon--competenceType',
        normalizedType.toLowerCase(),
        ...extraClassNames
    ];

    return createSpriteIcon(
        symbolId,
        classNames,
        label,
        formatterParams.spritePath ?? DEFAULT_SPRITE_PATH
    );
}


/**
 * Format a flexibility-check value and color its cell by comparing it with
 * the PR row value for the same skill column.
 */
function flexibilityCheckFormatter(cell) {
    const value = cell.getValue();
    const cellElement = cell.getElement();

    // A formatter may run again after a redraw or data update.
    cellElement.classList.remove(
        FLEXIBILITY_MET_CLASS,
        FLEXIBILITY_UNMET_CLASS
    );

    const field = cell.getField();
    const tableData = cell.getTable().getData();
    const positionRequirementsRow = tableData.find(row => row?.Type === 'PR');
    const requiredValue = positionRequirementsRow?.[field];

    const normalizedValue = value == null || value === ''
        ? null
        : Number(value);
    const normalizedRequiredValue = requiredValue == null || requiredValue === ''
        ? null
        : Number(requiredValue);

    if (
        Number.isFinite(normalizedValue)
        && Number.isFinite(normalizedRequiredValue)
    ) {
        cellElement.classList.add(
            normalizedValue >= normalizedRequiredValue
                ? FLEXIBILITY_MET_CLASS
                : FLEXIBILITY_UNMET_CLASS
        );
    }

    return value ?? '';
}


/**
 * Main row-driven formatter used by generated skill columns.
 *
 * The row's Type value determines which formatter handles the current skill
 * cell. Type-column formatting is assigned separately by the column builder.
 */
export function competenceMatrixFormatter(cell, formatterParams = {}) {
    const value = cell.getValue();
    const field = cell.getField();

    if (field === 'Type') {
        return competenceTypeFormatter(cell, formatterParams);
    }

    const {Type} = cell.getRow().getData();

    switch (Type) {
        case 'E':
        case 'P':
            return competenceScoreFormatter(cell);
        case 'FC':
            return flexibilityCheckFormatter(cell);
        case 'PR':
        default:
            return value ?? '';
    }
}
