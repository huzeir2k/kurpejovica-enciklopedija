/**
 * Relationship Vocabulary
 *
 * A relationship is stored once, as "A is <type> of B". Seen from B it keeps its
 * type (A is B's parent); seen from A it has to be inverted (B is A's child).
 */

/** Types that can be recorded */
export const RELATIONSHIP_TYPES = [
  'parent', 'child', 'spouse', 'sibling',
  'grandparent', 'grandchild',
  'uncle', 'aunt', 'nephew', 'niece', 'cousin',
  'brother_in_law', 'sister_in_law', 'father_in_law', 'mother_in_law',
]

// Members have no recorded gender, so some inverses need a neutral name
const INVERSES = {
  parent: 'child',
  child: 'parent',
  spouse: 'spouse',
  sibling: 'sibling',
  cousin: 'cousin',
  grandparent: 'grandchild',
  grandchild: 'grandparent',
  uncle: 'nephew_or_niece',
  aunt: 'nephew_or_niece',
  nephew: 'aunt_or_uncle',
  niece: 'aunt_or_uncle',
  aunt_or_uncle: 'nephew_or_niece',
  nephew_or_niece: 'aunt_or_uncle',
  brother_in_law: 'sibling_in_law',
  sister_in_law: 'sibling_in_law',
  sibling_in_law: 'sibling_in_law',
  father_in_law: 'child_in_law',
  mother_in_law: 'child_in_law',
  child_in_law: 'parent_in_law',
  parent_in_law: 'child_in_law',
}

/**
 * Get the same relationship as seen from the other person
 * @param {string} type - Relationship type
 * @returns {string} Inverse type; unknown types are returned unchanged
 */
export const inverseRelationship = (type) => INVERSES[type] || type
