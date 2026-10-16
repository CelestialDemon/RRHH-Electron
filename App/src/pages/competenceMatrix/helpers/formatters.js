import { formatToGridIndexString } from "../../../functions/utilities/data_formatting_utilities.js";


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
const COMPETENCE_SCORE_LEVELS = Object.freeze([0, 1, 2, 3, 4]);


/** Build the stable DOM id used by class operations for a matrix cell. */
export function getCompetenceMatrixCellElementId(rowIndex, columnName) {
    if (rowIndex == null || columnName == null) return '';

    const normalizedRowIndex = String(rowIndex).trim();
    const normalizedColumnName = String(columnName).trim();
    if (!normalizedRowIndex || !normalizedColumnName) return '';

    return [
        'competence-matrix-cell',
        formatToGridIndexString(normalizedRowIndex),
        formatToGridIndexString(normalizedColumnName)
    ].join('-');
}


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


function getCompetenceScoreLabel(score) {
    return score === 0 ? 'Not applicable' : `Skill level ${score}`;
}


/**
 * Promote an opened score selector to the browser's top layer.
 *
 * Keeping the menu in the cell preserves its ownership and lifecycle, while
 * the Popover API lets it escape Tabulator's header and scroll clipping. The
 * existing `hidden` class remains the single source of visibility state.
 */
function bindCompetenceScoreSelectorTopLayer(selector, anchor) {
    if (
        typeof selector.showPopover !== 'function'
        || typeof selector.hidePopover !== 'function'
        || typeof globalThis.MutationObserver !== 'function'
    ) {
        return;
    }

    selector.setAttribute('popover', 'manual');

    let listenerController = null;

    const isPopoverOpen = () => selector.matches(':popover-open');
    const stopPositionTracking = () => {
        listenerController?.abort();
        listenerController = null;
    };
    const dismissSelector = () => {
        if (isPopoverOpen()) selector.hidePopover();
        selector.classList.add('hidden');
        stopPositionTracking();
    };
    const positionSelector = () => {
        if (!selector.isConnected || !anchor.isConnected) {
            stopPositionTracking();
            return;
        }

        const anchorRect = anchor.getBoundingClientRect();
        selector.style.setProperty(
            '--competence-score-selector-top',
            `${anchorRect.top + (anchorRect.height / 2)}px`
        );
        selector.style.setProperty(
            '--competence-score-selector-left',
            `${anchorRect.right + 4.5}px`
        );
    };
    const startPositionTracking = () => {
        stopPositionTracking();
        if (typeof window === 'undefined') return;

        listenerController = new AbortController();
        const listenerOptions = {
            capture: true,
            passive: true,
            signal: listenerController.signal
        };
        // Native popovers always sit in the browser's top layer. Close this
        // one on scroll so it cannot float over sticky matrix headers or the
        // page toolbar after its source cell moves underneath them.
        window.addEventListener('scroll', dismissSelector, listenerOptions);
        window.addEventListener('resize', positionSelector, listenerOptions);
    };
    const syncVisibility = () => {
        if (selector.classList.contains('hidden')) {
            if (isPopoverOpen()) selector.hidePopover();
            stopPositionTracking();
            return;
        }

        if (!selector.isConnected || !anchor.isConnected) return;
        positionSelector();
        if (!isPopoverOpen()) selector.showPopover();
        positionSelector();
        startPositionTracking();
    };

    const visibilityObserver = new MutationObserver(syncVisibility);
    visibilityObserver.observe(selector, {
        attributes: true,
        attributeFilter: ['class']
    });
    selector.addEventListener('toggle', event => {
        if (event.newState === 'closed') stopPositionTracking();
    });

    if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(syncVisibility);
    }
}


/**
 * Build the score menu beside a competence-matrix cell.
 *
 * Interaction will be wired separately. For now the shared `hidden` class
 * deliberately keeps the selector out of view and out of the tab order.
 */
function createCompetenceScoreSelector(currentScore, selectorId) {
    const selector = document.createElement('div');
    selector.id = selectorId;
    selector.classList.add(
        'dropdown',
        'dropdown--menu',
        'competence-matrix__score-selector',
        'hidden'
    );
    selector.setAttribute('role', 'listbox');
    selector.setAttribute('aria-label', 'Select skill level');

    COMPETENCE_SCORE_LEVELS.forEach(score => {
        const label = getCompetenceScoreLabel(score);
        const option = document.createElement('button');
        option.classList.add(
            'cell-option',
            'competence-matrix__score-selector-option'
        );
        option.type = 'button';
        option.dataset.score = String(score);
        option.setAttribute('role', 'option');
        option.setAttribute('aria-label', label);
        option.setAttribute('aria-selected', String(score === currentScore));
        option.appendChild(
            createSpriteIcon(
                `score_${score}`,
                ['icon--skillScores'],
                label
            )
        );
        selector.appendChild(option);
    });

    return selector;
}


/**
 * Formatter for the scores, the value should be from 0-4, and it generates an SVG icon representing the skill level.
 * @param {Tabulator.cell} cell Tabulator cell that we are about to format
 * @returns {HTMLElement} The SVG icon element representing the skill level.
 */
function competenceScoreFormatter(cell) {
    const value = cell.getValue();
    const row = cell.getRow();
    const {Type} = row.getData();

    if (Type !== 'P' && Type !== 'E') {
        return value ?? '';
    }

    const score = value == null ? 0 : Number(value);

    if (!Number.isInteger(score) || score < 0 || score > 4) {
        return '';
    }

    const wrapper = document.createElement('div');
    const columnDefinition = cell.getColumn().getDefinition();
    const columnName = columnDefinition.title ?? cell.getField();
    const selectorId = [
        'score-selector',
        row.getIndex(),
        formatToGridIndexString(columnName)
    ].join('-');

    wrapper.classList.add('competence-matrix__score-cell');
    wrapper.dataset.rowId = String(row.getIndex());
    wrapper.dataset.field = cell.getField();
    wrapper.appendChild(
        createSpriteIcon(
            `score_${score}`,
            ['icon--skillScores'],
            getCompetenceScoreLabel(score)
        )
    );
    wrapper.appendChild(createCompetenceScoreSelector(score, selectorId));

    const selector = wrapper.querySelector(
        '.competence-matrix__score-selector'
    );
    bindCompetenceScoreSelectorTopLayer(selector, wrapper);

    return wrapper;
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

    // Class operations need a stable target across Tabulator re-renders.
    if (!cellElement.id) {
        cellElement.id = getCompetenceMatrixCellElementId(
            cell.getRow()?.getIndex?.(),
            cell.getField()
        );
    }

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


/** Color an employee total by the required-score total of its first position. */
function employeeTotalScoreFormatter(cell) {
    const value = cell.getValue();
    const row = cell.getRow();
    const rowData = row.getData();
    const scoreCellElement = cell.getField() === 'totalScore'
        ? cell.getElement()
        : row.getCell?.('totalScore')?.getElement?.();

    if (!scoreCellElement) return value ?? '';

    scoreCellElement.classList.remove(
        FLEXIBILITY_MET_CLASS,
        FLEXIBILITY_UNMET_CLASS
    );

    if (rowData?.Type !== 'E') return value ?? '';

    const normalizedValue = rowData.totalScore == null || rowData.totalScore === ''
        ? null
        : Number(rowData.totalScore);
    const normalizedRequiredValue = (
        rowData.totalRequiredScore == null
        || rowData.totalRequiredScore === ''
    )
        ? null
        : Number(rowData.totalRequiredScore);

    if (
        Number.isFinite(normalizedValue)
        && Number.isFinite(normalizedRequiredValue)
    ) {
        scoreCellElement.classList.add(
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

    if (field === 'totalScore' || field === 'totalRequiredScore') {
        return employeeTotalScoreFormatter(cell);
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
